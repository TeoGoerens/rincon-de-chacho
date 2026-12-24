import React from "react";
import { NodeViewWrapper } from "@tiptap/react";

import NodeControls from "./NodeControls";

const PREVIEWS = {
  "cb-image": ({ src, caption }) => <img src={src} alt={caption} />,
  "cb-video": ({ src }) => (
    <video src={src} controls preload="metadata" playsInline />
  ),
  "cb-audio": ({ src }) => <audio src={src} controls preload="metadata" />,
  "cb-embed": ({ src }) => (
    <iframe src={src} title="Video embebido" allowFullScreen />
  ),
};

const MediaNodeView = ({ node, updateAttributes, deleteNode, selected }) => {
  const type = node.type.name;
  const { caption, size } = node.attrs;

  return (
    <NodeViewWrapper
      as="figure"
      data-type={type}
      data-size={size}
      className={selected ? "ce-node ce-node--selected" : "ce-node"}
    >
      <NodeControls
        size={type === "cb-audio" ? null : size}
        onSize={(value) => updateAttributes({ size: value })}
        onDelete={deleteNode}
      />
      {PREVIEWS[type](node.attrs)}
      <input
        className="ce-node-caption"
        value={caption}
        placeholder="Epígrafe (opcional)"
        onChange={(e) => updateAttributes({ caption: e.target.value })}
        onKeyDown={(e) => e.stopPropagation()}
      />
    </NodeViewWrapper>
  );
};

export default MediaNodeView;
