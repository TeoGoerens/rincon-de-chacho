import express, { Router } from "express";
import CronicaController from "../../controllers/cronica/cronicaController.js";
import authMiddleware from "../../middlewares/auth/authMiddleware.js";
import adminAuthMiddleware from "../../middlewares/auth/adminAuthMiddleware.js";

const router = Router();
const controller = new CronicaController();
const admin = [authMiddleware, adminAuthMiddleware];

// ---------- SUBIDA DE ARCHIVOS POR PARTES ----------
router.post("/upload/init", admin, controller.initUpload);
router.put(
  "/upload/part",
  admin,
  express.raw({ type: "application/octet-stream", limit: "8mb" }),
  controller.uploadPart,
);
router.post("/upload/complete", admin, controller.completeUpload);
router.post("/upload/abort", admin, controller.abortUpload);

// ---------- GET ROUTES ----------
router.get("/", authMiddleware, controller.getAllCronicas);
router.get("/admin/all", admin, controller.getAllCronicasAdmin);
router.get("/:id", authMiddleware, controller.getCronicaById);

// ---------- POST ROUTES ----------
router.post("/", admin, controller.createCronica);
router.post("/:id/publish", admin, controller.publishCronica);
router.post("/:id/restore-original", admin, controller.restoreLegacyBody);

// ---------- PUT ROUTES ----------
router.put("/:id", admin, controller.updateCronicaById);
router.put("/:id/likes", authMiddleware, controller.updateCronicaLikesById);
router.put("/:id/views", authMiddleware, controller.updateCronicaViewsById);

// ---------- DELETE ROUTES ----------
router.delete("/:id", admin, controller.deleteCronicaById);

export default router;
