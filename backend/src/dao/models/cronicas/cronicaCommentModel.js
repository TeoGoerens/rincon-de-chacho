import mongoose from "mongoose";

const replySchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User", // Referencia a la colección de usuarios
    required: true,
  },
  reply: {
    type: String, // Contenido de la respuesta
    required: true,
  },
  likes: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User", // Usuarios que dieron corazón (antes, "Me gusta")
    },
  ],
  laughs: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  claps: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  // Votos del viejo "No me gusta": se conservan, pero ya no se usan
  dislikes: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  date: {
    type: Date,
    default: Date.now, // Fecha de la respuesta
  },
});

const commentSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User", // Referencia a la colección de usuarios
    required: true,
  },
  cronicaId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Cronica", // Referencia a la crónica asociada
    required: true,
  },
  comment: {
    type: String, // Contenido del comentario
    required: true,
  },
  likes: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User", // Usuarios que dieron corazón (antes, "Me gusta")
    },
  ],
  laughs: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  claps: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  // Votos del viejo "No me gusta": se conservan, pero ya no se usan
  dislikes: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  replies: [replySchema], // Respuestas al comentario
  date: {
    type: Date,
    default: Date.now, // Fecha del comentario
  },
});

const CronicaComment = mongoose.model("Cronica Comment", commentSchema);

export default CronicaComment;
