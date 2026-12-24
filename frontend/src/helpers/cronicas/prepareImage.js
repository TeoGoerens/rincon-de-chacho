/* Achica las fotos en el navegador antes de subirlas. Una foto de celular
   de 4 a 8 MB queda en unos cientos de KB sin diferencia visible. */

const MAX_SIDE = 2400;
const QUALITY = 0.86;

const decodeError = (file) => {
  const isHeic = /\.hei[cf]$/i.test(file.name) || /hei[cf]/i.test(file.type);
  return new Error(
    isHeic
      ? `"${file.name}" está en formato HEIC y este navegador no lo puede leer. Subila desde Safari o exportala como JPG.`
      : `No se pudo leer la imagen "${file.name}"`,
  );
};

export const prepareImage = async (file) => {
  // Un GIF puede ser animado: redibujarlo lo dejaría quieto
  if (file.type === "image/gif") return file;

  let bitmap;
  try {
    bitmap = await createImageBitmap(file); // respeta la rotación EXIF
  } catch {
    throw decodeError(file);
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);

  const context = canvas.getContext("2d");
  context.fillStyle = "#ffffff"; // JPG no tiene transparencia
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", QUALITY),
  );
  canvas.width = 0; // libera memoria: con 30 fotos seguidas importa en celular
  if (!blob) throw decodeError(file);

  // Si ya era liviana y no hizo falta achicarla, se sube la original
  const isWebReady = /^image\/(jpeg|png|webp)$/.test(file.type);
  if (scale === 1 && isWebReady && file.size <= blob.size) return file;

  const name = `${file.name.replace(/\.[^.]+$/, "")}.jpg`;
  return new File([blob], name, { type: "image/jpeg" });
};
