/* Almacenamiento multimedia de Crónicas en S3.

   Los archivos se suben EN PARTES (multipart upload): el navegador corta
   cada archivo en pedazos chicos y cada pedazo es un request corto e
   independiente. Así ningún envío llega a los límites de tiempo de nginx o
   de Node, y si se corta la conexión se reintenta solo ese pedazo.
   (Antes viajaba todo junto en un único request y con 30 fotos abortaba.) */

import crypto from "crypto";
import {
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import s3Client from "../config/s3/s3Client.js";

const environment =
  process.env.npm_lifecycle_event === "start" ? "production" : "development";

const FOLDER = `cronicas/${environment}/`;

/* S3 exige partes de 5 MB como mínimo (salvo la última) */
export const PART_SIZE = 6 * 1024 * 1024;
const MAX_FILE_SIZE = 2 * 1024 * 1024 * 1024; // 2 GB por archivo

const ALLOWED_TYPES = {
  image: ["image/jpeg", "image/png", "image/webp", "image/gif"],
  audio: null, // cualquier audio/*
  video: null, // cualquier video/*
};

const bucket = () => process.env.AWS_S3_BUCKET_NAME;

const badRequest = (message) => {
  const error = new Error(message);
  error.status = 400;
  return error;
};

const publicUrl = (key) =>
  `https://${bucket()}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;

export const isOwnMediaUrl = (url) =>
  typeof url === "string" && url.startsWith(publicUrl(FOLDER));

const assertOwnKey = (key) => {
  if (typeof key !== "string" || !key.startsWith(FOLDER)) {
    throw badRequest("La referencia del archivo no es válida");
  }
};

const assertUploadRef = (key, uploadId) => {
  assertOwnKey(key);
  if (typeof uploadId !== "string" || !uploadId) {
    throw badRequest("Falta el identificador de la subida");
  }
};

/* "Foto equipo ñandú.JPG" → "foto-equipo-nandu.jpg" */
const safeFileName = (name) =>
  String(name || "archivo")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(-80) || "archivo";

export const initUpload = async ({ kind, fileName, contentType, size }) => {
  if (!Object.hasOwn(ALLOWED_TYPES, kind)) {
    throw badRequest("Tipo de archivo no soportado");
  }

  const type = String(contentType || "").toLowerCase();
  const allowed = ALLOWED_TYPES[kind];
  if (allowed ? !allowed.includes(type) : !type.startsWith(`${kind}/`)) {
    throw badRequest(`El archivo "${fileName}" no tiene un formato soportado`);
  }

  if (!(Number(size) > 0)) {
    throw badRequest(`El archivo "${fileName}" está vacío`);
  }
  if (Number(size) > MAX_FILE_SIZE) {
    throw badRequest(`El archivo "${fileName}" supera los 2 GB`);
  }

  // UUID en la key: dos archivos con el mismo nombre nunca se pisan
  const key = `${FOLDER}${crypto.randomUUID()}_${safeFileName(fileName)}`;

  const { UploadId } = await s3Client.send(
    new CreateMultipartUploadCommand({
      Bucket: bucket(),
      Key: key,
      ContentType: type,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );

  return { key, uploadId: UploadId, partSize: PART_SIZE };
};

export const uploadPart = async ({ key, uploadId, partNumber, body }) => {
  assertUploadRef(key, uploadId);
  const number = Number(partNumber);
  if (!Number.isInteger(number) || number < 1 || number > 10000) {
    throw badRequest("Número de parte inválido");
  }
  if (!Buffer.isBuffer(body) || body.length === 0) {
    throw badRequest("La parte del archivo llegó vacía");
  }

  const { ETag } = await s3Client.send(
    new UploadPartCommand({
      Bucket: bucket(),
      Key: key,
      UploadId: uploadId,
      PartNumber: number,
      Body: body,
    }),
  );

  return { partNumber: number, etag: ETag };
};

export const completeUpload = async ({ key, uploadId, parts }) => {
  assertUploadRef(key, uploadId);
  if (!Array.isArray(parts) || parts.length === 0) {
    throw badRequest("No se recibió ninguna parte del archivo");
  }

  await s3Client.send(
    new CompleteMultipartUploadCommand({
      Bucket: bucket(),
      Key: key,
      UploadId: uploadId,
      MultipartUpload: {
        Parts: parts
          .map((p) => ({ PartNumber: Number(p.partNumber), ETag: p.etag }))
          .sort((a, b) => a.PartNumber - b.PartNumber),
      },
    }),
  );

  return { url: publicUrl(key) };
};

export const abortUpload = async ({ key, uploadId }) => {
  assertUploadRef(key, uploadId);
  await s3Client.send(
    new AbortMultipartUploadCommand({
      Bucket: bucket(),
      Key: key,
      UploadId: uploadId,
    }),
  );
};

/* Borra archivos por URL. Dos cuidados:
   - solo toca la carpeta del entorno actual: una base local con URLs de
     producción nunca puede borrar un archivo real;
   - si un borrado falla, sigue con los demás y no rompe la operación. */
export const deleteMediaByUrl = async (urls) => {
  const keys = [...new Set(urls)]
    .filter(Boolean)
    .map((url) => {
      try {
        return decodeURIComponent(new URL(url).pathname.slice(1));
      } catch {
        return null;
      }
    })
    .filter((key) => key?.startsWith(FOLDER));

  const results = await Promise.allSettled(
    keys.map((Key) =>
      s3Client.send(new DeleteObjectCommand({ Bucket: bucket(), Key })),
    ),
  );

  results.forEach((result, index) => {
    if (result.status === "rejected") {
      console.error(
        `No se pudo borrar de S3 ${keys[index]}:`,
        result.reason?.message,
      );
    }
  });
};
