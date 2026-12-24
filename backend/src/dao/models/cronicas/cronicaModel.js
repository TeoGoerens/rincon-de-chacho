import mongoose from "mongoose";

/* Un borrador puede estar incompleto; lo publicado, no. */
const requiredIfPublished = function () {
  return this.status !== "draft";
};

const mediaSchema = {
  url: { type: String, required: true },
  caption: { type: String, default: "" },
};

const cronicaSchema = new mongoose.Schema(
  {
    title: { type: String, required: requiredIfPublished },
    subtitle: { type: String, required: requiredIfPublished },
    year: { type: Number, required: requiredIfPublished },

    /* El default DEBE ser "published": las crónicas anteriores a este campo
       no lo tienen guardado y Mongoose les aplica el default al leerlas. */
    status: {
      type: String,
      enum: ["draft", "published"],
      default: "published",
    },
    publishedDate: { type: Date, default: Date.now },

    heroImage: { type: String, required: requiredIfPublished },
    /* Punto vertical de la portada que nunca se recorta (0 arriba, 100 abajo) */
    heroFocusY: { type: Number, min: 0, max: 100, default: 50 },

    body: { type: String, required: requiredIfPublished },
    /* Con qué editor se escribió el body. El default "quill" identifica a
       las crónicas históricas, que no tienen este campo guardado. */
    bodyFormat: {
      type: String,
      enum: ["quill", "tiptap"],
      default: "quill",
    },
    /* Copia intacta del texto histórico, guardada la primera vez que una
       crónica vieja se edita con el editor nuevo. */
    legacyBody: { type: String, default: null },

    views: { type: Number, default: 0 },
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],

    images: [mediaSchema],
    audios: [mediaSchema],
    videos: [mediaSchema],
  },
  {
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
    timestamps: true,
  },
);

const Cronica = mongoose.model("Cronica", cronicaSchema);
export default Cronica;
