import SolicitadaRepository from "../../repository/cronica/solicitadaRepository.js";
import { action } from "./cronicaController.js";
import {
  initUpload,
  uploadPart,
  completeUpload,
  abortUpload,
  solicitadaFolder,
  SOLICITADA_MAX_MB,
} from "../../helpers/cronicaStorage.js";

const repository = new SolicitadaRepository();

/* Cada usuario sube solo a su propia carpeta y con un tope de tamaño */
const uploadScope = (req) => ({
  folder: solicitadaFolder(req.user.id),
  maxMb: SOLICITADA_MAX_MB,
});

export default class SolicitadaController {
  // ---------- LECTURA ----------
  getOpen = action("Solicitadas obtenidas", (req) =>
    repository.getOpen(req.user.id),
  );

  getByCronica = action("Solicitadas obtenidas", async (req) => ({
    solicitadas: await repository.getByCronica(req.params.cid, req.user.id),
  }));

  getPeople = action("Usuarios obtenidos", async (req) => ({
    people: await repository.getPeople(req.user.id),
  }));

  getById = action("Solicitada obtenida", async (req) => ({
    solicitada: await repository.getById(req.params.id, req.user.id),
  }));

  // ---------- ESCRITURA ----------
  create = action("Solicitada publicada", async (req) => ({
    solicitada: await repository.create(req.user.id, req.body),
  }));

  update = action("Solicitada guardada", async (req) => ({
    solicitada: await repository.update(req.params.id, req.user.id, req.body),
  }));

  createReply = action("Descargo publicado", async (req) => ({
    solicitada: await repository.createReply(
      req.params.id,
      req.user.id,
      req.body,
    ),
  }));

  updateReply = action("Descargo guardado", async (req) => ({
    solicitada: await repository.updateReply(
      req.params.id,
      req.user.id,
      req.body,
    ),
  }));

  toggleReaction = action("Reacción actualizada", (req) =>
    repository.toggleReaction(req.params.id, req.user.id, req.body.reaction),
  );

  remove = action("Solicitada eliminada", async (req) => ({
    deletedId: await repository.remove(req.params.id, req.user.id),
  }));

  // ---------- SUBIDA DE ARCHIVOS POR PARTES ----------
  initUpload = action("Subida iniciada", (req) =>
    initUpload(req.body, uploadScope(req)),
  );

  uploadPart = action("Parte recibida", (req) =>
    uploadPart({ ...req.query, body: req.body }, uploadScope(req)),
  );

  completeUpload = action("Archivo subido", (req) =>
    completeUpload(req.body, uploadScope(req)),
  );

  abortUpload = action("Subida cancelada", (req) =>
    abortUpload(req.body, uploadScope(req)),
  );
}
