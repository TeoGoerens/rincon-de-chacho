import CronicaComment from "../../dao/models/cronicas/cronicaCommentModel.js";
import Cronica from "../../dao/models/cronicas/cronicaModel.js";

import { notifyComment } from "../../helpers/cronicaCommentEmails.js";

import baseRepository from "../baseRepository.js";

/* El corazón usa el campo de los "Me gusta" de siempre: así se conservan */
const REACTION_FIELDS = { laugh: "laughs", heart: "likes", clap: "claps" };

export default class CronicaCommentRepository extends baseRepository {
  constructor() {
    super(CronicaComment);
  }

  getAllCommentsByCronicaId = async (cronicaId) => {
    try {
      const commentsByCronica = await CronicaComment.find({
        cronicaId: cronicaId,
      })
        .select("-dislikes -replies.dislikes")
        .populate("userId", "first_name last_name profile_picture")
        .populate(
          "replies.userId",
          "first_name last_name profile_picture"
        )
        .sort({ date: -1 });
      if (!commentsByCronica) {
        throw new Error(`The requested cronica has no associated comments`);
      }

      // Las respuestas se leen como una charla: de la más vieja a la más nueva
      commentsByCronica.forEach((comment) => {
        comment.replies.sort((a, b) => a.date - b.date);
      });

      return commentsByCronica;
    } catch (error) {
      throw error;
    }
  };

  createCommentOnACronica = async (userId, cronicaId, comment) => {
    try {
      const cronica = await Cronica.find({ _id: cronicaId });

      if (cronica.length === 0) {
        throw new Error(`The requested cronica was not found`);
      }

      const newComment = new CronicaComment({
        userId,
        cronicaId,
        comment,
      });

      const savedComment = await newComment.save();

      // No se espera: el comentario ya está guardado y el aviso nunca lanza
      notifyComment({
        commentId: savedComment._id,
        senderId: userId,
        text: comment,
        isReply: false,
      });

      return savedComment;
    } catch (error) {
      throw error;
    }
  };

  /* Una reacción por persona: elegir otra reemplaza la anterior y repetir la
     misma la saca. Vale para un comentario o, con replyId, una respuesta. */
  toggleReaction = async (userId, { commentId, replyId, reaction }) => {
    const field = REACTION_FIELDS[reaction];
    if (!field) throw new Error("La reacción no es válida");

    const comment = await CronicaComment.findById(commentId);
    const target = replyId ? comment?.replies.id(replyId) : comment;
    if (!target) throw new Error("El comentario ya no existe");
    const hadIt = target[field].some((id) => id.toString() === userId);

    // Se modifica solo a este usuario: dos reacciones simultáneas no se pisan
    const prefix = replyId ? "replies.$[reply]." : "";
    const options = replyId
      ? { arrayFilters: [{ "reply._id": target._id }] }
      : {};
    const paths = Object.values(REACTION_FIELDS).map((f) => prefix + f);
    await CronicaComment.updateOne(
      { _id: commentId },
      { $pull: Object.fromEntries(paths.map((path) => [path, userId])) },
      options,
    );
    if (!hadIt) {
      await CronicaComment.updateOne(
        { _id: commentId },
        { $addToSet: { [prefix + field]: userId } },
        options,
      );
    }
    return { reaction: hadIt ? null : reaction };
  };

  updateCommentOnCronica = async (userId, commentId, comment) => {
    try {
      const commentExists = await CronicaComment.findById(commentId);

      if (!commentExists) {
        throw new Error(`The requested comment was not found`);
      }

      // Verificar si el usuario que intenta editar es el creador del comentario
      if (commentExists.userId.toString() !== userId) {
        throw new Error(`You are not authorized to edit this comment`);
      }

      // Actualizar el contenido del comentario
      commentExists.comment = comment;
      const updatedComment = await commentExists.save();

      return updatedComment;
    } catch (error) {
      throw error;
    }
  };

  deleteCommentFromCronica = async (userId, isAdmin, commentId) => {
    try {
      const commentExists = await CronicaComment.findById(commentId);

      if (!commentExists) {
        throw new Error(`The requested comment was not found`);
      }

      // Verificar si el usuario es el autor del comentario o un administrador
      if (commentExists.userId.toString() !== userId && !isAdmin) {
        throw new Error(`You are not authorized to delete this comment`);
      }

      // Eliminar el comentario utilizando deleteOne
      await CronicaComment.deleteOne({ _id: commentId });

      return commentExists;
    } catch (error) {
      throw error;
    }
  };

  createReplyOnAComment = async (userId, commentId, reply) => {
    try {
      // Verificar si el comentario original existe
      const commentExists = await CronicaComment.findById(commentId);

      if (!commentExists) {
        throw new Error(`The requested comment was not found`);
      }

      // Agregar la respuesta al comentario
      commentExists.replies.push({
        userId: userId,
        reply: reply,
      });

      // Guardar la actualización del comentario
      const updatedComment = await commentExists.save();

      // Avisar a los administradores y a los que participan del hilo. No se espera: la respuesta ya
      // está guardada y el aviso nunca lanza
      notifyComment({ commentId, senderId: userId, text: reply, isReply: true });

      return updatedComment;
    } catch (error) {
      throw error;
    }
  };

  updateReplyOnAComment = async (userId, commentId, replyId, reply) => {
    try {
      // Verificar si el comment existe
      const commentExists = await CronicaComment.findById(commentId);

      if (!commentExists) {
        throw new Error(`The requested comment was not found`);
      }

      // Verificar si la reply existe
      const replyExists = commentExists.replies.find((reply) =>
        reply._id.equals(replyId)
      );

      if (!replyExists) {
        throw new Error(`The requested reply was not found`);
      }

      // Verificar si el usuario es el autor de la respuesta
      if (replyExists.userId.toString() !== userId) {
        throw new Error(`You are not authorized to edit this reply`);
      }

      replyExists.reply = reply;

      const updatedComment = await commentExists.save();

      return updatedComment;
    } catch (error) {
      throw error;
    }
  };

  deleteReplyOnAComment = async (userId, isAdmin, commentId, replyId) => {
    try {
      // Verificar si el comment existe
      const commentExists = await CronicaComment.findById(commentId);

      if (!commentExists) {
        throw new Error(`The requested comment was not found`);
      }

      // Verificar si la reply existe
      const replyExists = commentExists.replies.find((reply) =>
        reply._id.equals(replyId)
      );

      if (!replyExists) {
        throw new Error(`The requested reply was not found`);
      }

      // Verificar si el usuario es el autor de la respuesta o un administrador
      if (replyExists.userId.toString() !== userId && !isAdmin) {
        throw new Error(`You are not authorized to delete this reply`);
      }

      commentExists.replies = commentExists.replies.filter(
        (r) => r._id.toString() !== replyId
      );

      const updatedComment = await commentExists.save();

      return updatedComment;
    } catch (error) {
      throw error;
    }
  };
}
