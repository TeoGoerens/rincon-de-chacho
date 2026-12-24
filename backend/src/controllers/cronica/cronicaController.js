import CronicaRepository from "../../repository/cronica/cronicaRepository.js";
import {
  initUpload,
  uploadPart,
  completeUpload,
  abortUpload,
} from "../../helpers/cronicaStorage.js";

const repository = new CronicaRepository();

/* Envuelve cada acción: responde { message, ...datos } y deriva los errores */
export const action = (message, handler) => async (req, res, next) => {
  try {
    const data = await handler(req);
    res.status(200).json({ message, ...data });
  } catch (error) {
    next(error);
  }
};

export default class CronicaController {
  // ---------- LECTURA ----------
  getAllCronicas = action("Crónicas obtenidas", async () => ({
    cronicas: await repository.getAllCronicas(),
  }));

  getAllCronicasAdmin = action("Crónicas obtenidas", async () => ({
    cronicas: await repository.getAllCronicasAdmin(),
  }));

  getCronicaById = action("Crónica obtenida", async (req) => ({
    cronica: await repository.getCronicaById(req.params.id, req.user.id),
  }));

  // ---------- ESCRITURA (ADMIN) ----------
  createCronica = action("Borrador creado", async (req) => ({
    cronica: await repository.createCronica(req.body),
  }));

  updateCronicaById = action("Crónica guardada", async (req) => ({
    cronica: await repository.updateCronicaById(req.params.id, req.body),
  }));

  publishCronica = action("Crónica publicada", async (req) =>
    repository.publishCronica(req.params.id, req.body.notify !== false),
  );

  restoreLegacyBody = action("Texto original restaurado", async (req) => ({
    cronica: await repository.restoreLegacyBody(req.params.id),
  }));

  deleteCronicaById = action("Crónica eliminada", async (req) => ({
    cronicaDeleted: await repository.deleteCronicaById(req.params.id),
  }));

  // ---------- SUBIDA DE ARCHIVOS POR PARTES (ADMIN) ----------
  initUpload = action("Subida iniciada", (req) => initUpload(req.body));

  uploadPart = action("Parte recibida", (req) =>
    uploadPart({ ...req.query, body: req.body }),
  );

  completeUpload = action("Archivo subido", (req) => completeUpload(req.body));

  abortUpload = action("Subida cancelada", (req) => abortUpload(req.body));

  // ---------- INTERACCIÓN ----------
  updateCronicaLikesById = action("Me gusta actualizado", async (req) => ({
    cronicaUpdated: await repository.updateCronicaLikesById(
      req.params.id,
      req.user.id,
    ),
  }));

  updateCronicaViewsById = action("Vista registrada", async (req) => ({
    cronicaUpdated: await repository.updateCronicaViewsById(req.params.id),
  }));
}
