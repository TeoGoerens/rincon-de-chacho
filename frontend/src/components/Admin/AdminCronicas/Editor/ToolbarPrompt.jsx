import React, { useState } from "react";

/* Renglón que aparece bajo la barra para pegar una dirección */
const ToolbarPrompt = ({ placeholder, confirmLabel, onConfirm, onCancel }) => {
  const [value, setValue] = useState("");

  const confirm = () => value.trim() && onConfirm(value.trim());

  return (
    <div className="ce-prompt">
      <input
        autoFocus
        type="url"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            confirm();
          }
          if (e.key === "Escape") onCancel();
        }}
      />
      <button
        type="button"
        className="ce-btn ce-btn--primary"
        onClick={confirm}
      >
        {confirmLabel}
      </button>
      <button type="button" className="ce-btn" onClick={onCancel}>
        Cancelar
      </button>
    </div>
  );
};

export default ToolbarPrompt;
