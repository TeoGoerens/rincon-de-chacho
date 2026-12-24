import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { EditorContent, useEditor } from "@tiptap/react";
import { toast } from "react-toastify";

import createCronica from "../../../../reactquery/cronica/createCronica";
import updateCronica from "../../../../reactquery/cronica/updateCronica";
import publishCronica from "../../../../reactquery/cronica/publishCronica";
import restoreCronicaOriginal from "../../../../reactquery/cronica/restoreCronicaOriginal";
import { getUserId } from "../../../../reactquery/getUserInformation";
import {
  isBodyEmpty,
  mediaUrlsInBody,
  quillToEditorHtml,
} from "../../../../helpers/cronicas/cronicaBody";

import CronicaArticle from "../../../Cronicas/CronicaArticle/CronicaArticle";
import SpinnerOverlay from "../../../Layout/Spinner/SpinnerOverlay";
import InfoTip from "../../AdminProde/InfoTip";
import ConfirmModal from "./ConfirmModal";
import EditorToolbar from "./EditorToolbar";
import MediaManager from "./MediaManager";
import insertBlock, { insertFromBatch, typeAfterMedia } from "./insertBlock";
import useUploadQueue, { kindOf } from "./useUploadQueue";
import { cronicaExtensions, NODE_BY_KIND } from "./cronicaExtensions";

const AUTOSAVE_MS = 1500;
const FIELD_BY_KIND = { image: "images", video: "videos", audio: "audios" };

const cleanMedia = (list) =>
  (list ?? []).map(({ url, caption, order }) => ({
    url,
    caption: caption ?? "",
    ...(order && { order }),
  }));

const toForm = (cronica) => ({
  title: cronica?.title ?? "",
  subtitle: cronica?.subtitle ?? "",
  year: cronica?.year ?? new Date().getFullYear(),
  heroImage: cronica?.heroImage ?? "",
  heroFocusY: cronica?.heroFocusY ?? 50,
  images: cleanMedia(cronica?.images),
  audios: cleanMedia(cronica?.audios),
  videos: cleanMedia(cronica?.videos),
});

/* El editor agrega un párrafo vacío al final por su cuenta: no es un cambio */
const normalizeHtml = (html) => html.replace(/(<p[^>]*><\/p>)+$/, "");

/* --------------- RESPALDO LOCAL ---------------
   Solo para crónicas ya publicadas: sus cambios no se guardan solos (sería
   publicarlos), así que quedan a salvo en este navegador. */
const backupKey = (cronicaId) => `cronica-backup:${getUserId()}:${cronicaId}`;

const readBackup = (cronicaId) => {
  try {
    const backup = JSON.parse(localStorage.getItem(backupKey(cronicaId)));
    return backup?.userId === getUserId() ? backup : null;
  } catch {
    return null;
  }
};

const CronicaEditor = ({ initial }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [cronicaId, setCronicaId] = useState(initial?._id ?? null);
  const [form, setForm] = useState(() => toForm(initial));
  const [usedUrls, setUsedUrls] = useState(() =>
    mediaUrlsInBody(initial?.body),
  );
  const [saveState, setSaveState] = useState("clean"); // clean | dirty | saving | error
  const [saveError, setSaveError] = useState("");
  const [modal, setModal] = useState(null); // null | publish | leave | restore
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);
  const [backup, setBackup] = useState(() =>
    initial ? readBackup(initial._id) : null,
  );

  const isPublished = initial?.status === "published";
  const isLegacy = initial?.bodyFormat === "quill";

  // Espejos síncronos: el autoguardado siempre lee lo último
  const formRef = useRef(form);
  const idRef = useRef(cronicaId);
  const version = useRef(0);
  const savedVersion = useRef(0);
  const bodyDirty = useRef(false);
  const baseline = useRef("");
  const saveChain = useRef(Promise.resolve());
  const uploadFiles = useRef(null);
  const pendingBackup = useRef(false);
  const heroInput = useRef(null);
  const inlineInput = useRef(null);
  const insertBatches = useRef([]); // archivos que van a entrar en el texto

  const isDirty = () => version.current !== savedVersion.current;

  const touch = useCallback(() => {
    version.current += 1;
    setSaveState("dirty");
  }, []);

  const change = useCallback(
    (changes) => {
      const next =
        typeof changes === "function" ? changes(formRef.current) : changes;
      formRef.current = { ...formRef.current, ...next };
      setForm(formRef.current);
      touch();
    },
    [touch],
  );

  /* --------------- EDITOR DE TEXTO --------------- */
  const initialHtml = useMemo(
    () => (isLegacy ? quillToEditorHtml(initial.body) : (initial?.body ?? "")),
    [initial, isLegacy],
  );

  const insertDropped = (files, position) => {
    if (!files?.length) return false;
    const mediaFiles = [...files].filter(kindOf);
    if (mediaFiles.length === 0) return false;
    uploadFiles.current(mediaFiles, {
      insert: true,
      position: position ?? null,
    });
    return true;
  };

  const editor = useEditor({
    extensions: cronicaExtensions,
    content: initialHtml,
    editorProps: {
      attributes: {
        class: "crb ce-prose",
        "aria-label": "Texto de la crónica",
      },
      handleTextInput: (view, from, to, text) => typeAfterMedia(view, text),
      handlePaste: (view, event) => insertDropped(event.clipboardData?.files),
      handleDrop: (view, event, slice, moved) => {
        if (moved || !event.dataTransfer?.files?.length) return false;
        const at = view.posAtCoords({
          left: event.clientX,
          top: event.clientY,
        });
        const handled = insertDropped(event.dataTransfer.files, at?.pos);
        if (handled) event.preventDefault();
        return handled;
      },
    },
    onCreate: ({ editor: e }) => {
      baseline.current = normalizeHtml(e.getHTML());
    },
    // Si se sigue escribiendo mientras sube, el lugar elegido se corre con el texto
    onTransaction: ({ transaction }) => {
      if (!transaction.docChanged) return;
      insertBatches.current.forEach((batch) => {
        batch.position = transaction.mapping.map(batch.position);
      });
    },
    onUpdate: ({ editor: e }) => {
      const html = normalizeHtml(e.getHTML());
      if (!bodyDirty.current && html === baseline.current) return;
      bodyDirty.current = true;
      setUsedUrls(mediaUrlsInBody(html));
      touch();
    },
  });

  const currentBody = useCallback(() => {
    // Texto viejo sin tocar: se muestra tal cual, sin convertir
    if (!bodyDirty.current) return initial?.body ?? "";
    const html = normalizeHtml(editor.getHTML());
    return isBodyEmpty(html) ? "" : html;
  }, [editor, initial]);

  /* --------------- GUARDAR ---------------
     Los guardados van en fila: nunca hay dos a la vez, así uno lento no
     puede pisar a otro más nuevo. Lanza el error si falla. */
  const save = useCallback(() => {
    const run = async () => {
      if (!isDirty() && idRef.current) return idRef.current;

      const savingVersion = version.current;
      const stripOrder = (list) =>
        list.map(({ url, caption }) => ({ url, caption }));
      const year = Number(formRef.current.year);
      const isYearReady = year >= 1900 && year <= 2100;
      const data = {
        ...formRef.current,
        // En un borrador, un año a medio escribir no frena el guardado
        year: isYearReady || isPublished ? formRef.current.year : "",
        images: stripOrder(formRef.current.images),
        audios: stripOrder(formRef.current.audios),
        videos: stripOrder(formRef.current.videos),
      };
      // El texto viaja solo si se editó: lo histórico no se convierte de más
      if (bodyDirty.current) data.body = currentBody();

      setSaveState("saving");
      try {
        if (idRef.current) {
          await updateCronica({ cronicaId: idRef.current, data });
        } else {
          const { cronica } = await createCronica(data);
          idRef.current = cronica._id;
          setCronicaId(cronica._id);
          // Cambia la URL sin desmontar la pantalla (hay subidas en curso)
          window.history.replaceState(
            window.history.state,
            "",
            `/admin/cronicas/editar/${cronica._id}`,
          );
        }
      } catch (error) {
        setSaveState("error");
        setSaveError(error.message);
        throw error;
      }

      savedVersion.current = savingVersion;
      setSaveError("");
      setSaveState(isDirty() ? "dirty" : "clean");
      if (!isDirty()) localStorage.removeItem(backupKey(idRef.current));
      queryClient.invalidateQueries({ queryKey: ["cronicas-admin"] });
      queryClient.invalidateQueries({ queryKey: ["fetchAllCronicas"] });
      queryClient.invalidateQueries({
        queryKey: ["fetchCronicaById", idRef.current],
      });
      return idRef.current;
    };

    const result = saveChain.current.then(run, run);
    saveChain.current = result.catch(() => {});
    return result;
  }, [currentBody, isPublished, queryClient]);

  // Borrador: se guarda solo. Publicada: respaldo local hasta "Guardar".
  useEffect(() => {
    if (saveState !== "dirty") return undefined;
    const timer = setTimeout(() => {
      if (!isPublished) {
        save().catch(() => {});
        return;
      }
      // Mientras haya un respaldo sin resolver, no se lo pisa
      if (pendingBackup.current) return;
      try {
        localStorage.setItem(
          backupKey(idRef.current),
          JSON.stringify({
            userId: getUserId(),
            savedAt: Date.now(),
            form: formRef.current,
            body: bodyDirty.current ? editor.getHTML() : null,
          }),
        );
      } catch {
        // Sin espacio en el navegador: queda el aviso al salir
      }
    }, AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [saveState, form, usedUrls, isPublished, save, editor]);

  pendingBackup.current = !!backup;

  /* --------------- SUBIDAS --------------- */
  const handleUploaded = useCallback(
    ({ kind, url, order, meta }) => {
      if (meta.hero) {
        change({ heroImage: url, heroFocusY: 50 });
        return;
      }

      const field = FIELD_BY_KIND[kind];
      change((current) => {
        // Terminan en cualquier orden: se respeta el orden en que se eligieron
        const list = [...current[field]];
        const at = list.findIndex((item) => item.order > order);
        list.splice(at === -1 ? list.length : at, 0, {
          url,
          caption: "",
          order,
        });
        return { [field]: list };
      });

      if (meta.insert && editor && !editor.isDestroyed) {
        const node = { type: NODE_BY_KIND[kind], attrs: { src: url } };
        insertFromBatch(editor, node, order, meta.batch);
      }
    },
    [change, editor],
  );

  const { uploads, addFiles, retry, cancel } = useUploadQueue(handleUploaded);

  const handleFiles = (files, { hero, insert, position } = {}) => {
    const meta = { hero, insert };
    if (insert) {
      meta.batch = {
        position: position ?? editor.state.selection.to,
        inserted: [],
      };
      insertBatches.current.push(meta.batch);
    }
    const rejected = addFiles(files, meta);
    if (rejected.length > 0) {
      toast.error(`No son fotos, videos ni audios: ${rejected.join(", ")}`);
    }
  };
  uploadFiles.current = handleFiles;

  const uploading = uploads.some((u) => u.status !== "error");

  /* --------------- SALIR SIN PERDER NADA --------------- */
  const uploadingRef = useRef(false);
  uploadingRef.current = uploading;
  const saveRef = useRef(save);
  saveRef.current = save;

  useEffect(() => {
    const warn = (event) => {
      if (!isDirty() && !uploadingRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const handleBack = async () => {
    if (uploading || (isPublished && isDirty())) {
      setModal("leave");
      return;
    }
    try {
      if (isDirty()) await save();
      navigate("/admin/cronicas");
    } catch {
      setModal("leave");
    }
  };

  /* --------------- ACCIONES --------------- */
  const handleSave = async () => {
    if (isPublished && missing.length > 0) {
      toast.error(
        `Una crónica publicada no puede quedar sin: ${missing.join(", ")}`,
      );
      return;
    }
    try {
      await save();
      toast.success(isPublished ? "Cambios publicados" : "Borrador guardado");
    } catch (error) {
      toast.error(error.message);
    }
  };

  const missing = [
    [form.title.trim(), "título"],
    [form.subtitle.trim(), "bajada"],
    [form.year, "año"],
    [form.heroImage, "portada"],
    [!isBodyEmpty(editor?.getHTML()), "texto"],
  ]
    .filter(([ok]) => !ok)
    .map(([, label]) => label);

  const handlePublish = async () => {
    setModal(null);
    setBusy(true);
    try {
      const id = await save(); // publica lo que se ve en pantalla
      const { failedEmails } = await publishCronica({ cronicaId: id, notify });
      queryClient.invalidateQueries({ queryKey: ["cronicas-admin"] });
      queryClient.invalidateQueries({ queryKey: ["fetchAllCronicas"] });
      queryClient.removeQueries({ queryKey: ["fetchCronicaById", id] });
      toast.success("¡Crónica publicada!");
      if (failedEmails?.length > 0) {
        toast.warn(`No se pudo avisar por mail a: ${failedEmails.join(", ")}`);
      }
      navigate(`/cronicas/${id}`);
    } catch (error) {
      toast.error(error.message);
      setBusy(false);
    }
  };

  const handleRestore = async () => {
    setModal(null);
    setBusy(true);
    try {
      await restoreCronicaOriginal(cronicaId);
      localStorage.removeItem(backupKey(cronicaId));
      queryClient.invalidateQueries({
        queryKey: ["fetchCronicaById", cronicaId],
      });
      toast.success("Volvió el texto original");
      navigate("/admin/cronicas");
    } catch (error) {
      toast.error(error.message);
      setBusy(false);
    }
  };

  const recoverBackup = () => {
    change(backup.form);
    if (backup.body)
      editor.commands.setContent(backup.body, { emitUpdate: true });
    setBackup(null);
  };

  const discardBackup = () => {
    localStorage.removeItem(backupKey(cronicaId));
    setBackup(null);
  };

  const insertMedia = (kind, { url, caption }) => {
    insertBlock(editor, {
      type: NODE_BY_KIND[kind],
      attrs: { src: url, caption },
    });
  };

  const insertMosaic = (images) => {
    insertBlock(editor, {
      type: "cb-mosaic",
      attrs: {
        images: images.map(({ url, caption }) => ({ src: url, alt: caption })),
      },
    });
  };

  /* Quitar un archivo también lo saca del relato. Sin historial: deshacer
     traería de vuelta una foto que ya no existe. */
  const deleteMedia = (field, url) => {
    const { state, view } = editor;
    const tr = state.tr.setMeta("addToHistory", false);
    state.doc.descendants((node, position) => {
      const at = tr.mapping.map(position);
      if (node.attrs.src === url) {
        tr.delete(at, at + node.nodeSize);
      } else if (node.type.name === "cb-mosaic") {
        const images = node.attrs.images.filter((image) => image.src !== url);
        if (images.length === 0) tr.delete(at, at + node.nodeSize);
        else if (images.length < node.attrs.images.length) {
          tr.setNodeMarkup(at, undefined, { ...node.attrs, images });
        }
      }
    });
    if (tr.docChanged) view.dispatch(tr);
    change((current) => ({
      [field]: current[field].filter((item) => item.url !== url),
    }));
  };

  if (!editor) return null;

  /* --------------- VISTA PREVIA --------------- */
  if (preview) {
    return (
      <div className="ce-preview">
        <div className="ce-preview-bar">
          <span>Vista previa</span>
          <button
            type="button"
            className="ce-btn ce-btn--primary"
            onClick={() => setPreview(null)}
          >
            Volver a editar
          </button>
        </div>
        <CronicaArticle cronica={preview} />
      </div>
    );
  }

  const STATUS_TEXT = {
    clean: cronicaId ? "Todo guardado" : "Borrador nuevo",
    dirty: isPublished ? "Cambios sin guardar" : "Guardando enseguida...",
    saving: "Guardando...",
    error: `No se pudo guardar: ${saveError}`,
  };

  return (
    <div className="ce">
      {busy && <SpinnerOverlay />}

      {/* ── Barra superior ── */}
      <header className="ce-bar">
        <button type="button" className="ce-btn" onClick={handleBack}>
          <i className="fa-solid fa-arrow-left"></i>
          <b>Volver</b>
        </button>
        <span
          className={`ce-badge ce-badge--${isPublished ? "published" : "draft"}`}
        >
          {isPublished ? "Publicada" : "Borrador"}
        </span>
        <span className={`ce-status ce-status--${saveState}`} role="status">
          {STATUS_TEXT[saveState]}
        </span>

        <div className="ce-bar-actions">
          <button
            type="button"
            className="ce-btn"
            onClick={() =>
              setPreview({
                ...form,
                body: currentBody(),
                bodyFormat: bodyDirty.current
                  ? "tiptap"
                  : (initial?.bodyFormat ?? "tiptap"),
                publishedDate: initial?.publishedDate ?? new Date(),
              })
            }
          >
            <i className="fa-regular fa-eye"></i>
            <b>Vista previa</b>
          </button>
          {(isPublished || saveState === "error") && (
            <button
              type="button"
              className={`ce-btn${isPublished ? " ce-btn--primary" : ""}`}
              disabled={saveState === "clean" || saveState === "saving"}
              onClick={handleSave}
            >
              {isPublished ? "Guardar" : "Reintentar"}
            </button>
          )}
          {!isPublished && (
            <button
              type="button"
              className="ce-btn ce-btn--primary"
              disabled={missing.length > 0 || uploading}
              title={
                uploading
                  ? "Esperá a que terminen de subir los archivos"
                  : missing.length > 0
                    ? `Falta: ${missing.join(", ")}`
                    : "Publicar la crónica"
              }
              onClick={() => setModal("publish")}
            >
              Publicar
            </button>
          )}
        </div>
      </header>

      {/* ── Avisos de estado ── */}
      {backup && (
        <div className="ce-notice">
          <p>
            Tenés cambios sin guardar del{" "}
            {new Date(backup.savedAt).toLocaleString("es-AR")}.
          </p>
          <button
            type="button"
            className="ce-btn ce-btn--primary"
            onClick={recoverBackup}
          >
            Recuperar
          </button>
          <button type="button" className="ce-btn" onClick={discardBackup}>
            Descartar
          </button>
        </div>
      )}
      {isLegacy && (
        <div className="ce-notice">
          <p>
            Esta crónica se escribió con el editor anterior. Podés cambiar fotos
            y datos sin alterar el texto. Si editás el texto, guardamos una
            copia del original.
          </p>
        </div>
      )}
      {initial?.hasLegacyBody && (
        <div className="ce-notice">
          <p>Hay una copia del texto original, anterior al editor nuevo.</p>
          <button
            type="button"
            className="ce-btn"
            onClick={() => setModal("restore")}
          >
            Volver al original
          </button>
        </div>
      )}
      {!isPublished && missing.length > 0 && cronicaId && (
        <p className="ce-missing">Para publicar falta: {missing.join(", ")}.</p>
      )}

      <div className="ce-layout">
        {/* ── Relato ── */}
        <section className="ce-card ce-writing">
          <textarea
            className="ce-title-input"
            rows={1}
            value={form.title}
            placeholder="Título de la crónica"
            aria-label="Título"
            onChange={(e) =>
              change({ title: e.target.value.replace(/\n/g, " ") })
            }
          />
          <textarea
            className="ce-subtitle-input"
            rows={2}
            value={form.subtitle}
            placeholder="Una bajada corta que invite a leer"
            aria-label="Bajada"
            onChange={(e) =>
              change({ subtitle: e.target.value.replace(/\n/g, " ") })
            }
          />

          <EditorToolbar
            editor={editor}
            onPickFiles={() => inlineInput.current.click()}
          />
          <EditorContent editor={editor} />
          <input
            ref={inlineInput}
            type="file"
            multiple
            hidden
            accept="image/*,video/*,audio/*,.opus,.m4a"
            onChange={(e) => {
              handleFiles(e.target.files, { insert: true });
              e.target.value = "";
            }}
          />
        </section>

        {/* ── Datos ── */}
        <aside className="ce-side">
          <section className="ce-card">
            <h2 className="ce-card-title">Año</h2>
            <input
              className="ce-input"
              type="number"
              min="1900"
              max="2100"
              value={form.year}
              aria-label="Año"
              onChange={(e) => change({ year: e.target.value })}
            />
          </section>

          <section className="ce-card">
            <h2 className="ce-card-title">
              Portada
              <InfoTip text="La portada ocupa toda la pantalla y se recorta según el dispositivo. Con el control elegís qué parte de la foto no se corta nunca." />
            </h2>
            {form.heroImage ? (
              <>
                <img
                  className="ce-hero-preview"
                  src={form.heroImage}
                  alt="Portada"
                  style={{ objectPosition: `50% ${form.heroFocusY}%` }}
                />
                <label className="ce-focus">
                  <span>Encuadre</span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={form.heroFocusY}
                    onChange={(e) =>
                      change({ heroFocusY: Number(e.target.value) })
                    }
                  />
                </label>
              </>
            ) : (
              <p className="ce-hero-empty">Todavía no hay portada</p>
            )}
            <button
              type="button"
              className="ce-btn"
              onClick={() => heroInput.current.click()}
            >
              {form.heroImage ? "Cambiar portada" : "Subir portada"}
            </button>
            <input
              ref={heroInput}
              type="file"
              hidden
              accept="image/*"
              onChange={(e) => {
                const [file] = e.target.files;
                if (file && kindOf(file) !== "image")
                  toast.error("La portada tiene que ser una imagen");
                else if (file) handleFiles([file], { hero: true });
                e.target.value = "";
              }}
            />
          </section>
        </aside>
      </div>

      <MediaManager
        media={form}
        heroImage={form.heroImage}
        usedUrls={usedUrls}
        uploads={uploads}
        onFiles={(files) => handleFiles(files)}
        onRetry={retry}
        onCancel={cancel}
        onChange={(field, list) => change({ [field]: list })}
        onInsert={insertMedia}
        onInsertMosaic={insertMosaic}
        onHero={(url) => change({ heroImage: url, heroFocusY: 50 })}
        onDelete={deleteMedia}
      />

      {modal === "publish" && (
        <ConfirmModal
          title="¿Publicar la crónica?"
          text="La van a poder leer todos. Se publica tal como la ves ahora."
          confirmLabel="Publicar"
          onConfirm={handlePublish}
          onCancel={() => setModal(null)}
        >
          <label className="ce-check">
            <input
              type="checkbox"
              checked={notify}
              onChange={(e) => setNotify(e.target.checked)}
            />
            <span>Avisar por mail a todos los usuarios</span>
          </label>
        </ConfirmModal>
      )}
      {modal === "restore" && (
        <ConfirmModal
          title="¿Volver al texto original?"
          text="Se pierde el texto actual. Las fotos, videos y audios no cambian."
          confirmLabel="Volver al original"
          danger
          onConfirm={handleRestore}
          onCancel={() => setModal(null)}
        />
      )}
      {modal === "leave" && (
        <ConfirmModal
          title="¿Salir de la crónica?"
          text={
            uploading
              ? "Hay archivos que todavía no terminaron de subir y se van a perder."
              : isPublished
                ? "Los cambios no están publicados. Te los guardamos en este navegador para la próxima."
                : "Los últimos cambios no se pudieron guardar."
          }
          confirmLabel="Salir"
          danger
          onConfirm={() => navigate("/admin/cronicas")}
          onCancel={() => setModal(null)}
        />
      )}
    </div>
  );
};

export default CronicaEditor;
