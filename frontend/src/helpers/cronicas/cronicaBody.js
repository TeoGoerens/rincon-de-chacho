/* ═══════════════════════════════════════════════════════════
   TEXTO DE LAS CRÓNICAS
   Conviven dos formatos guardados en la base:
   - "quill":  crónicas históricas, escritas con el editor anterior.
   - "tiptap": las escritas (o editadas) con el editor actual.

   Las históricas NUNCA se reescriben para mostrarlas: se adaptan al vuelo
   al fondo oscuro. Solo se convierten si alguien edita su texto, y en ese
   caso el backend guarda una copia del original.
   ═══════════════════════════════════════════════════════════ */

import DOMPurify from "dompurify";

const VIDEO_HOSTS =
  /^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com|player\.vimeo\.com)\//;

const purifier = DOMPurify(window);

purifier.addHook("uponSanitizeElement", (node, data) => {
  if (data.tagName === "iframe") {
    // Quill guarda algunas URLs sin protocolo (//www.youtube.com/...)
    const src = (node.getAttribute("src") || "").replace(
      /^(https?:)?\/\//,
      "https://",
    );
    if (VIDEO_HOSTS.test(src)) node.setAttribute("src", src);
    else node.remove();
  }
});

purifier.addHook("afterSanitizeAttributes", (node) => {
  if (node.tagName === "A" && node.getAttribute("href")) {
    node.setAttribute("target", "_blank");
    node.setAttribute("rel", "noopener noreferrer");
  }
  if (node.tagName === "IMG") {
    node.setAttribute("loading", "lazy");
    node.setAttribute("decoding", "async");
  }
});

const sanitize = (html) =>
  purifier.sanitize(html || "", {
    ADD_TAGS: ["iframe"],
    ADD_ATTR: [
      "allowfullscreen",
      "frameborder",
      "target",
      "controls",
      "preload",
      "playsinline",
    ],
    FORBID_TAGS: ["style", "form", "input", "button", "textarea", "select"],
  });

const parse = (html) => new DOMParser().parseFromString(html, "text/html").body;

/* --------------- COLORES DEL EDITOR ANTERIOR --------------- */

const parseRgb = (value) => {
  const match = value?.match(/rgba?\(([^)]+)\)/);
  if (!match) return null;
  const [r, g, b, a = 1] = match[1]
    .split(/[,/\s]+/)
    .filter(Boolean)
    .map(Number);
  return { r, g, b, a };
};

const luminance = ({ r, g, b }) => {
  const [lr, lg, lb] = [r, g, b].map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
};

const DARK_LUMINANCE = luminance({ r: 10, g: 10, b: 10 }); // --bg-deep

/* El sitio era claro: un texto negro o azul oscuro sería invisible hoy.
   Se respeta el color elegido solo si se lee bien (7:1) sobre el fondo. */
const isReadableOnDark = (rgb) =>
  (luminance(rgb) + 0.05) / (DARK_LUMINANCE + 0.05) >= 7;

const adaptLegacyColors = (root) => {
  root.querySelectorAll("[style]").forEach((element) => {
    const color = parseRgb(toRgb(element.style.color));
    const background = parseRgb(toRgb(element.style.backgroundColor));

    if (color && !isReadableOnDark(color)) element.style.color = "";

    element.style.backgroundColor = "";
    const isHighlight =
      background &&
      background.a > 0 &&
      luminance(background) < 0.95 &&
      luminance(background) > 0.02;
    if (isHighlight) {
      element.classList.add("crb-legacy-mark");
      element.style.color = "";
    }

    if (!element.getAttribute("style")) element.removeAttribute("style");
  });
};

/* Normaliza nombres ("red") y hex a rgb() usando el propio navegador */
const colorProbe = document.createElement("canvas").getContext("2d");
function toRgb(value) {
  if (!value) return null;
  if (value.startsWith("rgb")) return value;
  if (!colorProbe) return null;
  colorProbe.fillStyle = "#000";
  colorProbe.fillStyle = value;
  const hex = colorProbe.fillStyle;
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`;
}

/* --------------- MOSTRAR --------------- */

export const renderCronicaBody = (body, format) => {
  const root = parse(sanitize(body));
  if (format !== "tiptap") adaptLegacyColors(root);
  return root.innerHTML;
};

/* --------------- CONVERTIR AL EDITOR NUEVO --------------- */

const indentOf = (element) =>
  Number(element.className.match(/ql-indent-(\d)/)?.[1] ?? 0);

/* Quill guarda las listas anidadas "planas", con el nivel en una clase */
const nestLists = (root) => {
  root.querySelectorAll("ol, ul").forEach((list) => {
    const items = [...list.children].filter((child) => child.tagName === "LI");
    if (!items.some((item) => indentOf(item) > 0)) return;

    const lastAtLevel = [];
    items.forEach((item) => {
      // Un nivel sin padre (salteado) se cuelga del más profundo disponible
      const level = Math.min(indentOf(item), lastAtLevel.length);
      if (level > 0) {
        const parent = lastAtLevel[level - 1];
        let nested = [...parent.children].find(
          (child) => child.tagName === list.tagName,
        );
        if (!nested) {
          nested = document.createElement(list.tagName);
          parent.appendChild(nested);
        }
        nested.appendChild(item);
      }
      lastAtLevel[level] = item;
      lastAtLevel.length = level + 1;
    });
  });
};

export const quillToEditorHtml = (body) => {
  const root = parse(sanitize(body));

  nestLists(root);

  ["center", "right", "justify"].forEach((align) => {
    root.querySelectorAll(`.ql-align-${align}`).forEach((element) => {
      element.style.textAlign = align;
    });
  });

  // Los resaltados pasan a ser resaltados del editor nuevo
  adaptLegacyColors(root);
  root.querySelectorAll(".crb-legacy-mark").forEach((element) => {
    const mark = document.createElement("mark");
    mark.append(...element.childNodes);
    element.append(mark);
  });

  // Una imagen dentro de un párrafo es un bloque propio en el editor nuevo
  root
    .querySelectorAll("p img, h1 img, h2 img, h3 img, li img")
    .forEach((image) => {
      const block = image.closest("p, h1, h2, h3, h4, h5, h6, ol, ul");
      if (!block || block.parentElement !== root) return;
      const isAlone =
        !block.textContent.trim() && block.querySelectorAll("img").length === 1;
      if (isAlone) {
        block.replaceWith(image);
        return;
      }
      // Se parte el párrafo en el lugar exacto de la imagen
      if (block.tagName === "P") {
        const range = document.createRange();
        range.setStartAfter(image);
        range.setEndAfter(block.lastChild);
        const rest = block.cloneNode(false);
        rest.append(range.extractContents());
        block.after(image, rest);
        if (!rest.textContent.trim() && !rest.querySelector("img"))
          rest.remove();
        if (!block.textContent.trim() && !block.querySelector("img"))
          block.remove();
      } else {
        block.after(image);
      }
    });

  // Videos de YouTube/Vimeo embebidos
  root.querySelectorAll("iframe").forEach((iframe) => {
    const figure = document.createElement("figure");
    figure.dataset.type = "cb-embed";
    iframe.replaceWith(figure);
    figure.append(iframe);
  });

  return root.innerHTML;
};

/* --------------- UTILIDADES --------------- */

/* URL común de YouTube o Vimeo → URL para embeber (null si no se reconoce) */
export const toEmbedUrl = (value) => {
  let url;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www|m)\./, "");
  let id = null;

  if (host === "youtu.be") id = url.pathname.slice(1).split("/")[0];
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id =
      url.searchParams.get("v") ||
      url.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]+)/)?.[1];
  }
  if (id && /^[\w-]{6,20}$/.test(id)) {
    return `https://www.youtube-nocookie.com/embed/${id}`;
  }

  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const vimeoId = url.pathname.match(/(\d{6,})/)?.[1];
    if (vimeoId) return `https://player.vimeo.com/video/${vimeoId}`;
  }
  return null;
};

export const readingMinutes = (body) => {
  const words = (parse(sanitize(body)).textContent || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return Math.max(1, Math.round(words.length / 200));
};

export const isBodyEmpty = (body) => {
  const root = parse(body || "");
  return (
    !root.textContent.trim() && !root.querySelector("img, video, audio, iframe")
  );
};

/* URLs de archivos usados dentro del relato: la galería del final muestra
   solo lo que NO apareció ya en el texto. */
export const mediaUrlsInBody = (body) => {
  const urls = new Set();
  parse(body || "")
    .querySelectorAll("img[src], video[src], audio[src]")
    .forEach((element) => urls.add(element.getAttribute("src")));
  return urls;
};
