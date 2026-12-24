import React from "react";

const SIZES = [
  { value: "normal", label: "Normal", title: "Del ancho del texto" },
  { value: "wide", label: "Ancha", title: "Más ancha que el texto" },
  { value: "full", label: "Completa", title: "De lado a lado de la pantalla" },
];

/* Controles que aparecen sobre una foto, video, audio o mosaico */
const NodeControls = ({ size, onSize, onDelete }) => (
  <div className="ce-node-controls" contentEditable={false}>
    <button
      type="button"
      data-drag-handle
      title="Arrastrar"
      aria-label="Arrastrar"
    >
      <i className="fa-solid fa-grip-vertical"></i>
    </button>
    {size &&
      SIZES.map((option) => (
        <button
          key={option.value}
          type="button"
          title={option.title}
          className={size === option.value ? "is-active" : ""}
          onClick={() => onSize(option.value)}
        >
          {option.label}
        </button>
      ))}
    <button
      type="button"
      title="Sacar del relato (el archivo no se borra)"
      aria-label="Sacar del relato"
      onClick={onDelete}
    >
      <i className="fa-solid fa-xmark"></i>
    </button>
  </div>
);

export default NodeControls;
