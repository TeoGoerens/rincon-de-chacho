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

/* Archivos de las solicitadas: una carpeta por usuario */
export const solicitadaFolder = (userId) =>
  `${FOLDER}solicitadas/${userId}/`;
export const SOLICITADA_MAX_MB = 500;

/* S3 exige partes de 5 MB como mínimo (salvo la última) */
export const PART_SIZE = 6 * 1024 * 1024;
const MAX_FILE_MB = 2048;

/* Dónde puede subir quien llama, y hasta cuánto pesa cada archivo */
const ADMIN_SCOPE = { folder: FOLDER, maxMb: MAX_FILE_MB };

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

/* La URL debe venir ya normalizada: una con "../" parecería estar en la
   carpeta permitida y en realidad apuntaría a un archivo ajeno. */
export const isOwnMediaUrl = (url, folder = FOLDER) => {
  if (typeof url !== "string" || !url.startsWith(publicUrl(folder))) {
    return false;
  }
  return !url.includes("%") && new URL(url).href === url;
};

const assertOwnKey = (key, folder) => {
  if (typeof key !== "string" || !key.startsWith(folder)) {
    throw badRequest("La referencia del archivo no es válida");
  }
};

const assertUploadRef = (key, uploadId, folder) => {
  assertOwnKey(key, folder);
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

export const initUpload = async (
  { kind, fileName, contentType, size },
  { folder, maxMb } = ADMIN_SCOPE,
) => {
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
  if (Number(size) > maxMb * 1024 * 1024) {
    throw badRequest(
      `El archivo "${fileName}" supera los ${maxMb >= 1024 ? `${maxMb / 1024} GB` : `${maxMb} MB`}`,
    );
  }

  // UUID en la key: dos archivos con el mismo nombre nunca se pisan
  const key = `${folder}${crypto.randomUUID()}_${safeFileName(fileName)}`;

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

export const uploadPart = async (
  { key, uploadId, partNumber, body },
  { folder, maxMb } = ADMIN_SCOPE,
) => {
  assertUploadRef(key, uploadId, folder);
  const maxParts = Math.ceil((maxMb * 1024 * 1024) / PART_SIZE);
  const number = Number(partNumber);
  if (!Number.isInteger(number) || number < 1 || number > maxParts) {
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

export const completeUpload = async (
  { key, uploadId, parts },
  { folder } = ADMIN_SCOPE,
) => {
  assertUploadRef(key, uploadId, folder);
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

export const abortUpload = async (
  { key, uploadId },
  { folder } = ADMIN_SCOPE,
) => {
  assertUploadRef(key, uploadId, folder);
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
