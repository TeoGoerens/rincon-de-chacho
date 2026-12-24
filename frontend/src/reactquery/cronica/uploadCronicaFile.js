import cronicaRequest from "./cronicaRequest";
import { prepareImage } from "../../helpers/cronicas/prepareImage";

const MAX_ATTEMPTS = 4;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const assertActive = (signal) => {
  if (signal?.aborted) throw new DOMException("Subida cancelada", "AbortError");
};

/* Reintenta solo lo que tiene sentido reintentar: cortes de red y errores
   del servidor. Un 4xx (formato inválido, sin permisos) falla enseguida. */
const withRetry = async (task, signal) => {
  for (let attempt = 1; ; attempt += 1) {
    assertActive(signal);
    try {
      return await task();
    } catch (error) {
      assertActive(signal);
      const isClientError = error.status >= 400 && error.status < 500;
      if (isClientError || attempt === MAX_ATTEMPTS) throw error;
      await wait(1000 * 2 ** (attempt - 1));
    }
  }
};

/* Sube un archivo en partes de pocos MB y devuelve su URL pública.
   onProgress recibe un número de 0 a 1. basePath: "/upload" para el admin de
   crónicas, "/solicitadas/upload" para cualquier usuario. */
const uploadCronicaFile = async ({
  file,
  kind,
  onProgress,
  signal,
  basePath = "/upload",
}) => {
  const source = kind === "image" ? await prepareImage(file) : file;
  assertActive(signal);

  const { key, uploadId, partSize } = await withRetry(
    () =>
      cronicaRequest("post", `${basePath}/init`, {
        kind,
        fileName: source.name,
        contentType: source.type,
        size: source.size,
      }),
    signal,
  );

  try {
    const parts = [];
    for (let start = 0; start < source.size; start += partSize) {
      const chunk = source.slice(start, start + partSize);
      const partNumber = parts.length + 1;

      const { etag } = await withRetry(
        () =>
          cronicaRequest("put", `${basePath}/part`, chunk, {
            params: { key, uploadId, partNumber },
            headers: { "Content-Type": "application/octet-stream" },
            signal,
            onUploadProgress: ({ loaded }) =>
              onProgress?.(
                Math.min((start + Math.min(loaded, chunk.size)) / source.size, 0.99),
              ),
          }),
        signal,
      );
      parts.push({ partNumber, etag });
    }

    const { url } = await withRetry(
      () =>
        cronicaRequest("post", `${basePath}/complete`, {
          key,
          uploadId,
          parts,
        }),
      signal,
    );
    onProgress?.(1);
    return url;
  } catch (error) {
    cronicaRequest("post", `${basePath}/abort`, { key, uploadId }).catch(() => {});
    throw error;
  }
};

export default uploadCronicaFile;
