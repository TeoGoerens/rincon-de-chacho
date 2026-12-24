import express, { Router } from "express";
import SolicitadaController from "../../controllers/cronica/solicitadaController.js";
import authMiddleware from "../../middlewares/auth/authMiddleware.js";
import adminAuthMiddleware from "../../middlewares/auth/adminAuthMiddleware.js";

const router = Router();
const controller = new SolicitadaController();

router.use(authMiddleware);

// ---------- SUBIDA DE ARCHIVOS POR PARTES ----------
router.post("/upload/init", controller.initUpload);
router.put(
  "/upload/part",
  express.raw({ type: "application/octet-stream", limit: "8mb" }),
  controller.uploadPart,
);
router.post("/upload/complete", controller.completeUpload);
router.post("/upload/abort", controller.abortUpload);

// ---------- GET ROUTES ----------
router.get("/", controller.getOpen);
router.get("/people", controller.getPeople);
router.get("/cronica/:cid", controller.getByCronica);
router.get("/:id", controller.getById);

// ---------- POST ROUTES ----------
router.post("/", controller.create);
router.post("/:id/reply", controller.createReply);

// ---------- PUT ROUTES ----------
router.put("/:id", controller.update);
router.put("/:id/reaction", controller.toggleReaction);
router.put("/:id/reply", adminAuthMiddleware, controller.updateReply);

// ---------- DELETE ROUTES ----------
router.delete("/:id", controller.remove);

export default router;
