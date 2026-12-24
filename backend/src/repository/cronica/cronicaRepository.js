import mongoose from "mongoose";
import User from "../../dao/models/userModel.js";
import Cronica from "../../dao/models/cronicas/cronicaModel.js";
import CronicaComment from "../../dao/models/cronicas/cronicaCommentModel.js";
import baseRepository from "../baseRepository.js";

import { sendBulkEmail } from "../../helpers/sendBulkEmail.js";
import {
  buildProdeEmailHTML,
  escapeHtml,
} from "../../helpers/prodeEmailTemplate.js";
import {
  archiveOpenSolicitadas,
  reopenSolicitadas,
} from "./solicitadaRepository.js";
import { deleteMediaByUrl, isOwnMediaUrl } from "../../helpers/cronicaStorage.js";

const MEDIA_FIELDS = ["images", "audios", "videos"];

const httpError = (message, status = 400) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

const assertValidId = (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw httpError("El ID de la crónica no es válido");
  }
};

/* Todas las URLs de archivos que usa una crónica */
const collectMediaUrls = (cronica) => [
  cronica.heroImage,
  ...MEDIA_FIELDS.flatMap((field) => (cronica[field] ?? []).map((m) => m.url)),
];

const withCommentCount = [
  {
    $lookup: {
      from: "cronica comments",
      localField: "_id",
      foreignField: "cronicaId",
      as: "comments",
    },
  },
  { $addFields: { commentCount: { $size: "$comments" } } },
];

/* El listado no necesita el texto ni la multimedia: solo cuántos hay */
const LIST_STAGES = [
  ...withCommentCount,
  {
    $addFields: {
      status: { $ifNull: ["$status", "published"] },
      imageCount: { $size: { $ifNull: ["$images", []] } },
      audioCount: { $size: { $ifNull: ["$audios", []] } },
      videoCount: { $size: { $ifNull: ["$videos", []] } },
    },
  },
  {
    $project: {
      comments: 0,
      body: 0,
      legacyBody: 0,
      images: 0,
      audios: 0,
      videos: 0,
    },
  },
  { $sort: { year: -1, publishedDate: -1 } },
];

export default class CronicaRepository extends baseRepository {
  constructor() {
    super(Cronica);
  }

  /* --------------- LISTADOS --------------- */
  getAllCronicas = () =>
    // $ne y no "published": las históricas no tienen el campo status
    Cronica.aggregate([{ $match: { status: { $ne: "draft" } } }, ...LIST_STAGES]);

  getAllCronicasAdmin = () => Cronica.aggregate(LIST_STAGES);

  /* --------------- DETALLE --------------- */
  getCronicaById = async (cronicaId, userId) => {
    assertValidId(cronicaId);

    const [cronica] = await Cronica.aggregate([
      { $match: { _id: new mongoose.Types.ObjectId(cronicaId) } },
      ...withCommentCount,
      {
        $addFields: {
          status: { $ifNull: ["$status", "published"] },
          bodyFormat: { $ifNull: ["$bodyFormat", "quill"] },
          heroFocusY: { $ifNull: ["$heroFocusY", 50] },
          hasLegacyBody: { $gt: ["$legacyBody", null] },
        },
      },
      // Quiénes pusieron me gusta: solo lo que se muestra, nunca el mail
      {
        $lookup: {
          from: "users",
          let: { likes: { $ifNull: ["$likes", []] } },
          pipeline: [
            { $match: { $expr: { $in: ["$_id", "$$likes"] } } },
            { $project: { first_name: 1, last_name: 1, profile_picture: 1 } },
          ],
          as: "likeUsers",
        },
      },
      { $project: { comments: 0, legacyBody: 0 } },
    ]);

    if (!cronica) throw httpError("La crónica no fue encontrada", 404);

    if (cronica.status === "draft") {
      const user = await User.findById(userId).select("is_admin");
      if (!user?.is_admin) {
        throw httpError("La crónica no fue encontrada", 404);
      }
    }

    return cronica;
  };

  /* --------------- CREAR BORRADOR --------------- */
  createCronica = async (data) => {
    const cronica = new Cronica({ status: "draft", bodyFormat: "tiptap" });
    this.applyChanges(cronica, data);
    return cronica.save();
  };

  /* Copia al documento SOLO los campos presentes en data. Lo que no viene
     no se toca: así editar un epígrafe nunca altera el texto ni las fotos. */
  applyChanges = (cronica, data) => {
    const known = new Set(collectMediaUrls(cronica));
    const assertMedia = (url) => {
      if (!known.has(url) && !isOwnMediaUrl(url)) {
        throw httpError("Hay un archivo que no pertenece al sitio");
      }
    };

    if (data.title !== undefined) cronica.title = String(data.title).trim();
    if (data.subtitle !== undefined) {
      cronica.subtitle = String(data.subtitle).trim();
    }

    if (data.year !== undefined) {
      const year = Number(data.year);
      if (data.year === "" || data.year === null) {
        cronica.year = undefined;
      } else if (!Number.isInteger(year) || year < 1900 || year > 2100) {
        throw httpError("El año no es válido");
      } else {
        cronica.year = year;
      }
    }

    if (data.heroFocusY !== undefined) {
      const focus = Number(data.heroFocusY);
      if (Number.isFinite(focus)) {
        cronica.heroFocusY = Math.min(100, Math.max(0, Math.round(focus)));
      }
    }

    if (data.heroImage !== undefined) {
      if (data.heroImage) assertMedia(data.heroImage);
      cronica.heroImage = data.heroImage || undefined;
    }

    for (const field of MEDIA_FIELDS) {
      if (data[field] === undefined) continue;
      if (!Array.isArray(data[field])) {
        throw httpError("La multimedia enviada no es válida");
      }
      cronica[field] = data[field].map((item) => {
        assertMedia(item?.url);
        return { url: item.url, caption: String(item.caption ?? "").trim() };
      });
    }

    if (data.body !== undefined) {
      if (cronica.bodyFormat === "quill" && !cronica.legacyBody) {
        cronica.legacyBody = cronica.body;
      }
      cronica.body = String(data.body);
      cronica.bodyFormat = "tiptap";
    }
  };

  /* --------------- EDITAR --------------- */
  updateCronicaById = async (cronicaId, data) => {
    assertValidId(cronicaId);
    const cronica = await Cronica.findById(cronicaId);
    if (!cronica) throw httpError("La crónica no fue encontrada", 404);

    const before = collectMediaUrls(cronica);
    this.applyChanges(cronica, data);
    const updated = await cronica.save();

    /* Recién con el cambio guardado se borra de S3 lo que se quitó
       EXPLÍCITAMENTE, y solo si no quedó usado en otra parte. */
    const after = new Set(collectMediaUrls(updated));
    const texts = `${updated.body ?? ""}${updated.legacyBody ?? ""}`;
    await deleteMediaByUrl(
      before.filter((url) => url && !after.has(url) && !texts.includes(url)),
    );

    return updated;
  };

  /* --------------- PUBLICAR --------------- */
  publishCronica = async (cronicaId, notify) => {
    assertValidId(cronicaId);
    const cronica = await Cronica.findById(cronicaId);
    if (!cronica) throw httpError("La crónica no fue encontrada", 404);
    if (cronica.status !== "draft") {
      throw httpError("La crónica ya está publicada");
    }

    const missing = [
      [cronica.title, "el título"],
      [cronica.subtitle, "la bajada"],
      [cronica.year, "el año"],
      [cronica.heroImage, "la portada"],
      [cronica.body, "el texto"],
    ]
      .filter(([value]) => !value)
      .map(([, label]) => label);
    if (missing.length > 0) {
      throw httpError(`Para publicar falta: ${missing.join(", ")}`);
    }

    cronica.status = "published";
    cronica.publishedDate = new Date();
    await cronica.save();
    await archiveOpenSolicitadas(cronica);

    const failedEmails = notify ? await this.notifyPublication(cronica) : [];
    return { cronica, failedEmails };
  };

  notifyPublication = async (cronica) => {
    const users = await User.find({}, { first_name: 1, email: 1 });
    const subject = `La crónica ${cronica.year} ya está publicada`;

    const generateHTML = (user) =>
      buildProdeEmailHTML({
        section: "Cr&oacute;nicas",
        footerReason:
          "Recib&iacute;s este mail porque sos parte de elrincondechacho.com",
        iconHtml: "&#9998;",
        title: escapeHtml(cronica.title),
        bodyHtml: `Hola ${escapeHtml(user.first_name)}, ya pod&eacute;s leer la cr&oacute;nica ${cronica.year}.<br><br><em>${escapeHtml(cronica.subtitle)}</em>`,
        ctaLabel: "Leer la cr&oacute;nica",
        ctaUrl: `https://elrincondechacho.com/cronicas/${cronica._id}`,
      });

    const results = await Promise.allSettled(
      users.map((user) =>
        sendBulkEmail({ recipients: [user], subject, generateHTML }),
      ),
    );

    return results.flatMap((result, index) => {
      if (result.status === "fulfilled") return [];
      console.error("Falló un mail de nueva crónica:", result.reason?.message);
      return [users[index].email];
    });
  };

  /* --------------- VOLVER AL TEXTO ORIGINAL --------------- */
  restoreLegacyBody = async (cronicaId) => {
    assertValidId(cronicaId);
    const cronica = await Cronica.findById(cronicaId);
    if (!cronica) throw httpError("La crónica no fue encontrada", 404);
    if (!cronica.legacyBody) {
      throw httpError("Esta crónica no tiene un texto original guardado");
    }

    cronica.body = cronica.legacyBody;
    cronica.bodyFormat = "quill";
    cronica.legacyBody = null;
    return cronica.save();
  };

  /* --------------- LIKES Y VISTAS --------------- */
  updateCronicaLikesById = async (cronicaId, userId) => {
    assertValidId(cronicaId);
    // Sacar o poner en una sola operación: dos likes simultáneos no se pisan
    const removed = await Cronica.findOneAndUpdate(
      { _id: cronicaId, likes: userId },
      { $pull: { likes: userId } },
      { new: true, timestamps: false },
    ).select("likes");
    if (removed) return removed;

    const added = await Cronica.findByIdAndUpdate(
      cronicaId,
      { $addToSet: { likes: userId } },
      { new: true, timestamps: false },
    ).select("likes");
    if (!added) throw httpError("La crónica no fue encontrada", 404);
    return added;
  };

  updateCronicaViewsById = async (cronicaId) => {
    assertValidId(cronicaId);
    const updated = await Cronica.findOneAndUpdate(
      { _id: cronicaId, status: { $ne: "draft" } },
      { $inc: { views: 1 } },
      { new: true, timestamps: false },
    ).select("views");
    if (!updated) throw httpError("La crónica no fue encontrada", 404);
    return updated;
  };

  /* --------------- ELIMINAR --------------- */
  deleteCronicaById = async (cronicaId) => {
    assertValidId(cronicaId);
    const cronica = await Cronica.findByIdAndDelete(cronicaId);
    if (!cronica) throw httpError("La crónica no fue encontrada", 404);

    await CronicaComment.deleteMany({ cronicaId });
    await reopenSolicitadas(cronicaId);
    await deleteMediaByUrl(collectMediaUrls(cronica));
    return cronica;
  };
}
