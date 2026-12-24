/* Inserta un bloque multimedia SIN reemplazar lo que haya seleccionado: por
   defecto el editor pisa el bloque marcado, y al insertar dos fotos seguidas
   la segunda borraría a la primera. */

import { TextSelection } from "@tiptap/pm/state";

const isMedia = (node) => !!node?.type.name.startsWith("cb-") && node.isAtom;

/* Dónde va un bloque nuevo a partir de una posición cualquiera del texto:
   reemplaza el renglón vacío donde está el cursor o va después del párrafo */
const targetRange = (doc, position) => {
  const $pos = doc.resolve(Math.min(position, doc.content.size));
  if ($pos.depth === 0) return { from: $pos.pos, to: $pos.pos };
  const isEmptyLine = $pos.depth === 1 && $pos.parent.content.size === 0;
  return {
    from: isEmptyLine ? $pos.before(1) : $pos.after(1),
    to: $pos.after(1),
  };
};

/* position: opcional; sin ella, después de lo seleccionado */
const insertBlock = (editor, content, position) => {
  const { doc, selection } = editor.state;
  const range = targetRange(doc, position ?? selection.to);

  editor
    .chain()
    .insertContentAt(range, content, { updateSelection: false })
    .run();

  // Queda marcado lo recién insertado: el próximo va a continuación
  if (position == null)
    editor.chain().setNodeSelection(range.from).focus().run();
};

/* Subida de varios archivos juntos: cada uno entra apenas termina, pero
   respetando el orden en que se eligieron. batch = { position, inserted } */
export const insertFromBatch = (editor, node, order, batch) => {
  const { doc } = editor.state;
  const findNode = (url) => {
    let found = null;
    doc.descendants((child, at) => {
      if (child.attrs.src === url)
        found = { from: at, to: at + child.nodeSize };
    });
    return found;
  };

  const siblings = batch.inserted
    .map((item) => ({ ...item, at: findNode(item.url) }))
    .filter((item) => item.at)
    .sort((a, b) => a.order - b.order);
  const previous = siblings.filter((item) => item.order < order).pop();
  const next = siblings.find((item) => item.order > order);

  insertBlock(editor, node, previous?.at.to ?? next?.at.from ?? batch.position);
  batch.inserted.push({ url: node.attrs.src, order });
};

/* Escribir con una foto marcada agrega un renglón debajo, no la borra */
export const typeAfterMedia = (view, text) => {
  const { state } = view;
  if (!isMedia(state.selection.node)) return false;
  const at = state.selection.to;
  const paragraph = state.schema.nodes.paragraph.create(
    null,
    state.schema.text(text),
  );
  const tr = state.tr.insert(at, paragraph);
  const cursor = at + 1 + text.length;
  tr.setSelection(TextSelection.create(tr.doc, cursor));
  view.dispatch(tr.scrollIntoView());
  return true;
};

export default insertBlock;
