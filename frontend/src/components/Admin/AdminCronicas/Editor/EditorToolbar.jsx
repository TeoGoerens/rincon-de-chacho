import React, { useState } from "react";
import { useEditorState } from "@tiptap/react";
import { toast } from "react-toastify";

import { toEmbedUrl } from "../../../../helpers/cronicas/cronicaBody";
import insertBlock from "./insertBlock";
import ToolbarPrompt from "./ToolbarPrompt";

const align = (value, icon, title) => ({
  icon,
  title,
  active: (e) => e.isActive({ textAlign: value }),
  run: (c) => c.setTextAlign(value),
});

const GROUPS = [
  [
    {
      icon: "fa-rotate-left",
      title: "Deshacer (Ctrl+Z)",
      run: (c) => c.undo(),
      can: (e) => e.can().undo(),
    },
    {
      icon: "fa-rotate-right",
      title: "Rehacer (Ctrl+Y)",
      run: (c) => c.redo(),
      can: (e) => e.can().redo(),
    },
  ],
  [
    {
      text: "Capítulo",
      title: "Título de capítulo",
      active: (e) => e.isActive("heading", { level: 2 }),
      run: (c) => c.toggleHeading({ level: 2 }),
    },
    {
      text: "Subtítulo",
      title: "Subtítulo",
      active: (e) => e.isActive("heading", { level: 3 }),
      run: (c) => c.toggleHeading({ level: 3 }),
    },
  ],
  [
    {
      icon: "fa-bold",
      title: "Negrita (Ctrl+B)",
      active: (e) => e.isActive("bold"),
      run: (c) => c.toggleBold(),
    },
    {
      icon: "fa-italic",
      title: "Cursiva (Ctrl+I)",
      active: (e) => e.isActive("italic"),
      run: (c) => c.toggleItalic(),
    },
    {
      icon: "fa-underline",
      title: "Subrayado (Ctrl+U)",
      active: (e) => e.isActive("underline"),
      run: (c) => c.toggleUnderline(),
    },
    {
      icon: "fa-strikethrough",
      title: "Tachado",
      active: (e) => e.isActive("strike"),
      run: (c) => c.toggleStrike(),
    },
    {
      icon: "fa-highlighter",
      title: "Resaltar",
      active: (e) => e.isActive("highlight"),
      run: (c) => c.toggleHighlight(),
    },
  ],
  [
    align("left", "fa-align-left", "Alinear a la izquierda"),
    align("center", "fa-align-center", "Centrar"),
    align("right", "fa-align-right", "Alinear a la derecha"),
  ],
  [
    {
      icon: "fa-list-ul",
      title: "Lista",
      active: (e) => e.isActive("bulletList"),
      run: (c) => c.toggleBulletList(),
    },
    {
      icon: "fa-list-ol",
      title: "Lista numerada",
      active: (e) => e.isActive("orderedList"),
      run: (c) => c.toggleOrderedList(),
    },
  ],
  [
    {
      icon: "fa-quote-left",
      text: "Cita",
      title: "Frase destacada en grande",
      active: (e) => e.isActive("blockquote"),
      run: (c) => c.toggleBlockquote(),
    },
    {
      icon: "fa-thumbtack",
      text: "Recuadro",
      title: "Recuadro para un dato o anécdota aparte",
      active: (e) => e.isActive("cb-callout"),
      run: (c, e) =>
        e.isActive("cb-callout")
          ? c.lift("cb-callout")
          : c.wrapIn("cb-callout"),
    },
    {
      icon: "fa-minus",
      text: "Pausa",
      title: "Separador entre escenas",
      run: (c) => c.setHorizontalRule(),
    },
  ],
];

const BUTTONS = GROUPS.flat();

const EditorToolbar = ({ editor, onPickFiles }) => {
  const [prompt, setPrompt] = useState(null); // null | "link" | "embed"

  // Un string plano como estado: solo re-renderiza si cambia algún botón
  const flags = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      BUTTONS.map(
        (b) => `${b.active?.(e) ? 1 : 0}${b.can && !b.can(e) ? 1 : 0}`,
      ).join("|") + `|${e.isActive("link") ? 1 : 0}`,
  }).split("|");
  const linkActive = flags[flags.length - 1] === "1";

  const handleLink = () => {
    if (linkActive) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    if (editor.state.selection.empty) {
      toast.info("Primero seleccioná el texto que va a llevar el link");
      return;
    }
    setPrompt("link");
  };

  const confirmLink = (url) => {
    const href = /^(https?:|mailto:)/i.test(url) ? url : `https://${url}`;
    editor.chain().focus().setLink({ href }).run();
    setPrompt(null);
  };

  const confirmEmbed = (url) => {
    const src = toEmbedUrl(url);
    if (!src) {
      toast.error("No reconozco ese link de YouTube o Vimeo");
      return;
    }
    insertBlock(editor, { type: "cb-embed", attrs: { src } });
    setPrompt(null);
  };

  return (
    <div className="ce-toolbar-wrap">
      <div className="ce-toolbar" role="toolbar" aria-label="Formato del texto">
        {GROUPS.map((group) => (
          <div className="ce-toolbar-group" key={group[0].title}>
            {group.map((button) => {
              const flag = flags[BUTTONS.indexOf(button)];
              return (
                <button
                  key={button.title}
                  type="button"
                  title={button.title}
                  aria-label={button.title}
                  aria-pressed={flag[0] === "1"}
                  className={flag[0] === "1" ? "is-active" : ""}
                  disabled={flag[1] === "1"}
                  onClick={() =>
                    button.run(editor.chain().focus(), editor).run()
                  }
                >
                  {button.icon && <i className={`fa-solid ${button.icon}`}></i>}
                  {button.text && <b>{button.text}</b>}
                </button>
              );
            })}
          </div>
        ))}
        <div className="ce-toolbar-group">
          <button
            type="button"
            title={linkActive ? "Quitar link" : "Agregar link"}
            className={linkActive ? "is-active" : ""}
            onClick={handleLink}
          >
            <i className="fa-solid fa-link"></i>
          </button>
          <button
            type="button"
            title="Insertar foto, video o audio acá"
            onClick={onPickFiles}
          >
            <i className="fa-solid fa-image"></i>
            <b>Archivo</b>
          </button>
          <button
            type="button"
            title="Insertar un video de YouTube o Vimeo"
            onClick={() => setPrompt("embed")}
          >
            <i className="fa-brands fa-youtube"></i>
          </button>
        </div>
      </div>

      {prompt && (
        <ToolbarPrompt
          key={prompt}
          placeholder={
            prompt === "link"
              ? "Pegá la dirección del link"
              : "Pegá el link del video de YouTube o Vimeo"
          }
          confirmLabel={prompt === "link" ? "Agregar link" : "Insertar video"}
          onConfirm={prompt === "link" ? confirmLink : confirmEmbed}
          onCancel={() => setPrompt(null)}
        />
      )}
    </div>
  );
};

export default EditorToolbar;
