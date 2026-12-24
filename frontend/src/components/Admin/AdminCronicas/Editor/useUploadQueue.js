import { useCallback, useEffect, useRef, useState } from "react";
import uploadCronicaFile from "../../../../reactquery/cronica/uploadCronicaFile";

const MAX_PARALLEL = 3;

const KIND_BY_EXTENSION = {
  jpg: "image",
  jpeg: "image",
  png: "image",
  webp: "image",
  gif: "image",
  heic: "image",
  heif: "image",
  mp3: "audio",
  m4a: "audio",
  aac: "audio",
  ogg: "audio",
  opus: "audio",
  wav: "audio",
  mp4: "video",
  mov: "video",
  m4v: "video",
  webm: "video",
};
const TYPE_BY_EXTENSION = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  aac: "audio/aac",
  ogg: "audio/ogg",
  opus: "audio/ogg",
  wav: "audio/wav",
  mp4: "video/mp4",
  mov: "video/quicktime",
  m4v: "video/mp4",
  webm: "video/webm",
};

const extensionOf = (file) => file.name.split(".").pop().toLowerCase();

export const kindOf = (file) => {
  const kind = file.type.split("/")[0];
  return ["image", "audio", "video"].includes(kind)
    ? kind
    : (KIND_BY_EXTENSION[extensionOf(file)] ?? null);
};

/* Algunos celulares no informan el tipo (por ejemplo, audios .opus) */
const withType = (file) => {
  if (file.type) return file;
  const type = TYPE_BY_EXTENSION[extensionOf(file)];
  return type ? new File([file], file.name, { type }) : file;
};

/* Cola de subida: cada archivo va por su lado, de a 3 en simultáneo. Si uno
   falla, los demás siguen y ese se puede reintentar solo.
   onUploaded recibe { kind, url, order, meta }. */
const useUploadQueue = (onUploaded, basePath) => {
  const [uploads, setUploads] = useState([]);
  const controllers = useRef(new Map());
  const nextOrder = useRef(0);
  const onUploadedRef = useRef(onUploaded);
  onUploadedRef.current = onUploaded;

  const patch = useCallback((id, changes) => {
    setUploads((prev) =>
      prev.map((u) => (u.id === id ? { ...u, ...changes } : u)),
    );
  }, []);

  const start = useCallback(
    async (upload) => {
      const controller = new AbortController();
      controllers.current.set(upload.id, controller);
      try {
        const url = await uploadCronicaFile({
          file: upload.file,
          kind: upload.kind,
          signal: controller.signal,
          basePath,
          onProgress: (progress) => patch(upload.id, { progress }),
        });
        if (controller.signal.aborted) return;
        setUploads((prev) => prev.filter((u) => u.id !== upload.id));
        onUploadedRef.current({ ...upload, url });
      } catch (error) {
        if (controller.signal.aborted) return;
        patch(upload.id, { status: "error", error: error.message });
      } finally {
        controllers.current.delete(upload.id);
      }
    },
    [patch, basePath],
  );

  // Toma de la cola mientras haya lugar
  useEffect(() => {
    const active = uploads.filter((u) => u.status === "uploading").length;
    const next = uploads
      .filter((u) => u.status === "queued")
      .slice(0, Math.max(0, MAX_PARALLEL - active));
    if (next.length === 0) return;

    const ids = new Set(next.map((u) => u.id));
    setUploads((prev) =>
      prev.map((u) => (ids.has(u.id) ? { ...u, status: "uploading" } : u)),
    );
    next.forEach(start);
  }, [uploads, start]);

  useEffect(() => {
    const running = controllers.current;
    return () => running.forEach((controller) => controller.abort());
  }, []);

  /* Devuelve los nombres de los archivos que no son foto, video ni audio */
  const addFiles = useCallback((files, meta = {}) => {
    const rejected = [];
    const added = [];
    [...files].forEach((file) => {
      const kind = kindOf(file);
      if (!kind) {
        rejected.push(file.name);
        return;
      }
      nextOrder.current += 1;
      added.push({
        id: `upload-${nextOrder.current}`,
        order: nextOrder.current,
        file: withType(file),
        name: file.name,
        kind,
        meta,
        progress: 0,
        status: "queued",
        error: null,
      });
    });
    setUploads((prev) => [...prev, ...added]);
    return rejected;
  }, []);

  const retry = useCallback(
    (id) => patch(id, { status: "queued", progress: 0, error: null }),
    [patch],
  );

  const cancel = useCallback((id) => {
    controllers.current.get(id)?.abort();
    setUploads((prev) => prev.filter((u) => u.id !== id));
  }, []);

  return { uploads, addFiles, retry, cancel };
};

export default useUploadQueue;
