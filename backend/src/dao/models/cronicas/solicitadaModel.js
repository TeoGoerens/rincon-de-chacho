import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

const mediaFields = {
  images: [{ _id: false, url: { type: String, required: true } }],
  videos: [{ _id: false, url: { type: String, required: true } }],
  audios: [{ _id: false, url: { type: String, required: true } }],
};

/* El descargo del etiquetado: uno solo por solicitada */
const replySchema = new mongoose.Schema(
  {
    text: { type: String, required: true },
    ...mediaFields,
    date: { type: Date, default: Date.now },
  },
  { _id: false },
);

const solicitadaSchema = new mongoose.Schema(
  {
    authorId: { type: ObjectId, ref: "User", required: true },
    title: { type: String, required: true },
    text: { type: String, required: true },
    ...mediaFields,

    /* Orienta al administrador; no limita para qué la usa después */
    purpose: { type: String, enum: ["cronica", "premio"], required: true },
    /* private: la ven solo su autor y los administradores */
    visibility: { type: String, enum: ["public", "private"], required: true },

    taggedId: { type: ObjectId, ref: "User", default: null },
    reply: { type: replySchema, default: null },

    laughs: [{ type: ObjectId, ref: "User" }],
    likes: [{ type: ObjectId, ref: "User" }],
    claps: [{ type: ObjectId, ref: "User" }],

    /* null mientras está abierta. Al publicarse la crónica del año queda
       guardada con ella y la sección arranca vacía para la siguiente. */
    cronicaId: { type: ObjectId, ref: "Cronica", default: null, index: true },
  },
  { timestamps: true },
);

const Solicitada = mongoose.model("Solicitada", solicitadaSchema);
export default Solicitada;
