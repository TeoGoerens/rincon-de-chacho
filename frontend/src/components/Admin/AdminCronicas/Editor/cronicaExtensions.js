/* Bloques propios del editor de crónicas. Cada uno se guarda como HTML
   semántico (figure / aside), así el texto se puede mostrar sin el editor. */

import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import { Placeholder } from "@tiptap/extensions";

import MediaNodeView from "./MediaNodeView";
import MosaicNodeView from "./MosaicNodeView";

const MEDIA_SIZES = ["normal", "wide", "full"];

const sizeAttribute = {
  default: "normal",
  parseHTML: (element) => {
    const size = element.getAttribute("data-size");
    return MEDIA_SIZES.includes(size) ? size : "normal";
  },
  renderHTML: ({ size }) => ({ "data-size": size }),
};

const captionOf = (element) =>
  element.querySelector("figcaption")?.textContent?.trim() ?? "";

/* --------------- FOTO / VIDEO / AUDIO --------------- */
const createMediaNode = ({ name, tag, mediaAttributes, looseTag }) =>
  Node.create({
    name,
    group: "block",
    atom: true,
    draggable: true,

    addAttributes() {
      return {
        src: { default: null, rendered: false },
        caption: { default: "", rendered: false },
        size: sizeAttribute,
      };
    },

    parseHTML() {
      const rules = [
        {
          tag: `figure[data-type="${name}"]`,
          getAttrs: (element) => ({
            src: element.querySelector(tag)?.getAttribute("src"),
            caption: captionOf(element),
          }),
        },
      ];
      // Imágenes sueltas: las de crónicas viejas o pegadas desde otra web
      if (looseTag) {
        rules.push({
          tag: looseTag,
          getAttrs: (element) => ({
            src: element.getAttribute("src"),
            caption: element.getAttribute("alt") ?? "",
          }),
        });
      }
      return rules;
    },

    renderHTML({ node, HTMLAttributes }) {
      const { src, caption } = node.attrs;
      const children = [[tag, { src, ...mediaAttributes(node.attrs) }]];
      if (caption) children.push(["figcaption", {}, caption]);
      return [
        "figure",
        mergeAttributes(HTMLAttributes, { "data-type": name }),
        ...children,
      ];
    },

    addNodeView() {
      return ReactNodeViewRenderer(MediaNodeView);
    },
  });

const CronicaImage = createMediaNode({
  name: "cb-image",
  tag: "img",
  looseTag: "img[src]",
  mediaAttributes: ({ caption }) => ({ alt: caption }),
});

const CronicaVideo = createMediaNode({
  name: "cb-video",
  tag: "video",
  mediaAttributes: () => ({
    controls: "true",
    preload: "metadata",
    playsinline: "true",
  }),
});

const CronicaAudio = createMediaNode({
  name: "cb-audio",
  tag: "audio",
  mediaAttributes: () => ({ controls: "true", preload: "metadata" }),
});

/* --------------- YOUTUBE / VIMEO --------------- */
const CronicaEmbed = createMediaNode({
  name: "cb-embed",
  tag: "iframe",
  mediaAttributes: () => ({ allowfullscreen: "true", frameborder: "0" }),
});

/* --------------- MOSAICO DE FOTOS --------------- */
const CronicaMosaic = Node.create({
  name: "cb-mosaic",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      images: { default: [], rendered: false },
      caption: { default: "", rendered: false },
      size: { ...sizeAttribute, default: "wide" },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'figure[data-type="cb-mosaic"]',
        getAttrs: (element) => ({
          caption: captionOf(element),
          images: [...element.querySelectorAll("img")].map((image) => ({
            src: image.getAttribute("src"),
            alt: image.getAttribute("alt") ?? "",
          })),
        }),
      },
    ];
  },

  renderHTML({ node, HTMLAttributes }) {
    const { images, caption } = node.attrs;
    const children = [
      ["div", {}, ...images.map(({ src, alt }) => ["img", { src, alt }])],
    ];
    if (caption) children.push(["figcaption", {}, caption]);
    return [
      "figure",
      mergeAttributes(HTMLAttributes, {
        "data-type": "cb-mosaic",
        "data-count": images.length,
      }),
      ...children,
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(MosaicNodeView);
  },
});

/* --------------- RECUADRO "DATO" --------------- */
const CronicaCallout = Node.create({
  name: "cb-callout",
  group: "block",
  content: "paragraph+",
  defining: true,

  parseHTML() {
    return [{ tag: 'aside[data-type="cb-callout"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "aside",
      mergeAttributes(HTMLAttributes, { "data-type": "cb-callout" }),
      0,
    ];
  },
});

export const cronicaExtensions = [
  StarterKit.configure({
    link: { openOnClick: false, defaultProtocol: "https" },
  }),
  TextAlign.configure({ types: ["heading", "paragraph"] }),
  Highlight,
  Subscript,
  Superscript,
  Placeholder.configure({ placeholder: "Había una vez, un año..." }),
  CronicaImage,
  CronicaVideo,
  CronicaAudio,
  CronicaEmbed,
  CronicaMosaic,
  CronicaCallout,
];

/* Nombre del bloque según el tipo de archivo */
export const NODE_BY_KIND = {
  image: "cb-image",
  video: "cb-video",
  audio: "cb-audio",
};
