export const plural = (count, one, many) =>
  `${count} ${count === 1 ? one : many}`;

/* "12 fotos · 1 video": solo lo que tiene, nadie necesita leer "0 audios" */
const contentSummary = (cronica) =>
  [
    [cronica.imageCount, "foto", "fotos"],
    [cronica.videoCount, "video", "videos"],
    [cronica.audioCount, "audio", "audios"],
    [cronica.commentCount, "comentario", "comentarios"],
  ]
    .filter(([count]) => count > 0)
    .map(([count, one, many]) => plural(count, one, many))
    .join(" · ");

export default contentSummary;
