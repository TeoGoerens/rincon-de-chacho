import mongoose from "mongoose";
import User from "../../dao/models/userModel.js";
import Cronica from "../../dao/models/cronicas/cronicaModel.js";
import Solicitada from "../../dao/models/cronicas/solicitadaModel.js";
import {
  deleteMediaByUrl,
  isOwnMediaUrl,
  solicitadaFolder,
} from "../../helpers/cronicaStorage.js";
import {
  notifyNewSolicitada,
  notifyDescargo,
} from "../../helpers/solicitadaEmails.js";

const MAX_TITLE = 120;
const MAX_TEXT = 4000;
const MEDIA_LIMITS = {
  images: [5, "5 fotos"],
  videos: [1, "1 video"],
  audios: [1, "1 audio"],
};
const REACTION_FIELDS = { laugh: "laughs", heart: "likes", clap: "claps" };

const PERSON = "first_name last_name profile_picture";
const PEOPLE = [
  { path: "authorId", select: PERSON },
  { path: "taggedId", select: PERSON },
];

const httpError = (message, status = 400) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

const notFound = () => httpError("La solicitada no existe o fue eliminada", 404);

const assertValidId = (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw notFound();
};

const isAdmin = async (userId) =>
  Boolean((await User.findById(userId).select("is_admin"))?.is_admin);

const cleanText = (value, max, label) => {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) throw httpError(`Falta ${label}`);
  if (text.length > max) {
    throw httpError(`Te pasaste del máximo de ${max} caracteres en ${label}`);
  }
  return text;
};

const mediaUrls = (item) =>
  Object.keys(MEDIA_LIMITS).flatMap((field) =>
    (item?.[field] ?? []).map((media) => media.url),
  );

/* Cada uno adjunta solo archivos subidos por él (o los que ya estaban):
   si no, se podría enganchar y después borrar un archivo ajeno. */
const cleanMedia = (data, userId, known = []) =>
  Object.fromEntries(
    Object.entries(MEDIA_LIMITS).map(([field, [max, label]]) => {
      const list = Array.isArray(data[field]) ? data[field] : [];
      if (list.length > max) throw httpError(`Podés sumar hasta ${label}`);
      return [
        field,
        list.map((media) => {
          const url = media?.url;
          if (!known.includes(url) && !isOwnMediaUrl(url, solicitadaFolder(userId))) {
            throw httpError("Hay un archivo que no pertenece al sitio");
          }
          return { url };
        }),
      ];
    }),
  );

const deleteUnused = (before, after) => {
  const kept = new Set(mediaUrls(after));
  return deleteMediaByUrl(mediaUrls(before).filter((url) => !kept.has(url)));
};

/* Lo que cada usuario puede ver: las públicas, las suyas, y todo si es admin */
const visibleTo = (userId, admin) =>
  admin ? {} : { $or: [{ visibility: "public" }, { authorId: userId }] };

/* El año de la próxima crónica: el que sigue a la última publicada. Si se
   salteó algún año, no queda más atrás que el año pasado. */
const getOpenYear = async () => {
  const latest = await Cronica.findOne({ status: { $ne: "draft" } })
    .sort({ year: -1 })
    .select("year");
  const current = new Date().getFullYear();
  return latest?.year ? Math.max(latest.year + 1, current - 1) : current;
};

export default class SolicitadaRepository {
  /* --------------- LECTURA --------------- */
  getOpen = async (userId) => {
    const admin = await isAdmin(userId);
    const [year, solicitadas, privateCount] = await Promise.all([
      getOpenYear(),
      Solicitada.find({ cronicaId: null, ...visibleTo(userId, admin) })
        .sort({ createdAt: -1 })
        .populate(PEOPLE),
      Solicitada.countDocuments({ cronicaId: null, visibility: "private" }),
    ]);
    return { year, solicitadas, privateCount };
  };

  getByCronica = async (cronicaId, userId) => {
    assertValidId(cronicaId);
    return Solicitada.find({
      cronicaId,
      ...visibleTo(userId, await isAdmin(userId)),
    })
      .sort({ createdAt: 1 })
      .populate(PEOPLE);
  };

  getById = async (id, userId) => {
    assertValidId(id);
    const solicitada = await Solicitada.findOne({
      _id: id,
      ...visibleTo(userId, await isAdmin(userId)),
    }).populate([...PEOPLE, { path: "cronicaId", select: "year" }]);
    if (!solicitada) throw notFound();
    return solicitada;
  };

  /* A quiénes se puede etiquetar. Sin mails: lo consulta cualquier usuario. */
  getPeople = (userId) =>
    User.find({ _id: { $ne: userId } })
      .select(PERSON)
      .sort({ first_name: 1, last_name: 1 });

  /* --------------- PUBLICAR --------------- */
  create = async (userId, data) => {
    const { purpose, visibility } = data;
    if (!["cronica", "premio"].includes(purpose)) {
      throw httpError("Elegí para qué es la solicitada");
    }
    if (!["public", "private"].includes(visibility)) {
      throw httpError("Elegí quién la puede ver");
    }

    const taggedId = data.taggedId || null;
    if (purpose === "premio" && !taggedId) {
      throw httpError("Elegí a quién postulás para el premio");
    }
    if (taggedId) {
      if (String(taggedId) === String(userId)) {
        throw httpError("No podés etiquetarte a vos mismo");
      }
      const exists =
        mongoose.Types.ObjectId.isValid(taggedId) &&
        (await User.exists({ _id: taggedId }));
      if (!exists) throw httpError("La persona etiquetada no existe");
    }

    const solicitada = await Solicitada.create({
      authorId: userId,
      title: cleanText(data.title, MAX_TITLE, "el título"),
      text: cleanText(data.text, MAX_TEXT, "contar qué pasó"),
      ...cleanMedia(data, userId),
      purpose,
      visibility,
      taggedId,
    });

    // No se espera: ya está guardada y el aviso nunca lanza
    notifyNewSolicitada(solicitada._id);
    return solicitada;
  };

  /* --------------- EDITAR --------------- */
  /* Solo el autor y solo mientras no haya descargo: una acusación ya
     contestada no puede cambiar. A quién apunta y quién la ve quedan fijos,
     porque los avisos ya salieron. */
  update = async (id, userId, data) => {
    assertValidId(id);
    const current = await Solicitada.findOne({ _id: id, authorId: userId });
    if (!current) throw notFound();

    const updated = await Solicitada.findOneAndUpdate(
      { _id: id, authorId: userId, reply: null, cronicaId: null },
      {
        title: cleanText(data.title, MAX_TITLE, "el título"),
        text: cleanText(data.text, MAX_TEXT, "contar qué pasó"),
        ...cleanMedia(data, userId, mediaUrls(current)),
      },
      { new: true },
    );
    if (!updated) {
      throw httpError(
        current.cronicaId
          ? "La crónica de ese año ya se publicó: no se puede modificar"
          : "Ya tiene un descargo: no se puede modificar",
        409,
      );
    }
    await deleteUnused(current, updated);
    return updated;
  };

  /* --------------- DESCARGO --------------- */
  createReply = async (id, userId, data) => {
    assertValidId(id);
    const reply = {
      text: cleanText(data.text, MAX_TEXT, "tu descargo"),
      ...cleanMedia(data, userId),
      date: new Date(),
    };

    // Las condiciones van en la misma operación: nunca entran dos descargos
    const updated = await Solicitada.findOneAndUpdate(
      {
        _id: id,
        taggedId: userId,
        visibility: "public",
        reply: null,
        cronicaId: null,
      },
      { reply },
      { new: true },
    );
    if (!updated) {
      throw httpError("Esta solicitada ya no admite un descargo tuyo", 409);
    }

    notifyDescargo(updated._id);
    return updated;
  };

  /* Solo administradores: el descargo no lo puede cambiar quien lo escribió */
  updateReply = async (id, userId, data) => {
    assertValidId(id);
    const current = await Solicitada.findById(id);
    if (!current?.reply) throw notFound();

    const updated = await Solicitada.findByIdAndUpdate(
      id,
      {
        "reply.text": cleanText(data.text, MAX_TEXT, "el descargo"),
        ...Object.fromEntries(
          Object.entries(
            cleanMedia(data, userId, mediaUrls(current.reply)),
          ).map(([field, list]) => [`reply.${field}`, list]),
        ),
      },
      { new: true },
    );
    if (!updated) throw notFound();
    await deleteUnused(current.reply, updated.reply);
    return updated;
  };

  /* --------------- REACCIONES --------------- */
  /* Una por persona: elegir otra reemplaza la anterior, repetirla la saca */
  toggleReaction = async (id, userId, reaction) => {
    if (!Object.hasOwn(REACTION_FIELDS, reaction ?? "")) {
      throw httpError("La reacción no es válida");
    }
    const field = REACTION_FIELDS[reaction];
    const solicitada = await this.getById(id, userId);
    const hadIt = solicitada[field].some((user) => String(user) === userId);

    const mine = Object.values(REACTION_FIELDS).map((name) => [name, userId]);
    await Solicitada.updateOne(
      { _id: id },
      { $pull: Object.fromEntries(mine) },
      { timestamps: false },
    );
    if (!hadIt) {
      await Solicitada.updateOne(
        { _id: id },
        { $addToSet: { [field]: userId } },
        { timestamps: false },
      );
    }
    return { reaction: hadIt ? null : reaction };
  };

  /* --------------- ELIMINAR --------------- */
  remove = async (id, userId) => {
    assertValidId(id);
    const deleted = await Solicitada.findOneAndDelete(
      (await isAdmin(userId))
        ? { _id: id }
        : { _id: id, authorId: userId, reply: null, cronicaId: null },
    );
    if (!deleted) {
      throw httpError("No podés eliminar esta solicitada", 403);
    }
    await deleteMediaByUrl([...mediaUrls(deleted), ...mediaUrls(deleted.reply)]);
    return deleted._id;
  };
}

/* Al publicarse la crónica más nueva, las abiertas quedan guardadas con ella.
   Cargar una de años anteriores no toca las solicitadas en curso. */
export const archiveOpenSolicitadas = async (cronica) => {
  const isPast = await Cronica.exists({
    _id: { $ne: cronica._id },
    status: { $ne: "draft" },
    year: { $gte: cronica.year },
  });
  if (isPast) return;
  await Solicitada.updateMany(
    { cronicaId: null },
    { cronicaId: cronica._id },
    { timestamps: false },
  );
};

/* Si se elimina una crónica, sus solicitadas no se pierden: vuelven a abrirse */
export const reopenSolicitadas = (cronicaId) =>
  Solicitada.updateMany(
    { cronicaId },
    { cronicaId: null },
    { timestamps: false },
  );
