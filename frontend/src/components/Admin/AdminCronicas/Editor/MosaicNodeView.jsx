import React from "react";
import { NodeViewWrapper } from "@tiptap/react";

import NodeControls from "./NodeControls";

const MosaicNodeView = ({ node, updateAttributes, deleteNode, selected }) => {
  const { images, caption, size } = node.attrs;

  return (
    <NodeViewWrapper
      as="figure"
      data-type="cb-mosaic"
      data-size={size}
      data-count={images.length}
      className={selected ? "ce-node ce-node--selected" : "ce-node"}
    >
      <NodeControls
        size={size}
        onSize={(value) => updateAttributes({ size: value })}
        onDelete={deleteNode}
      />
      <div>
        {images.map((image) => (
          <img key={image.src} src={image.src} alt={image.alt} />
        ))}
      </div>
      <input
        className="ce-node-caption"
        value={caption}
        placeholder="Epígrafe del mosaico (opcional)"
        onChange={(e) => updateAttributes({ caption: e.target.value })}
        onKeyDown={(e) => e.stopPropagation()}
      />
    </NodeViewWrapper>
  );
};

export default MosaicNodeView;
