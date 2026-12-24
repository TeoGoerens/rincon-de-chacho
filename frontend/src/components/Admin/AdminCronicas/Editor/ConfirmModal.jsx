import React from "react";

/* Mismo aspecto que los modales globales de ButtonsStyle.css. No se cierra
   al hacer click afuera: hay que elegir una opción. */
const ConfirmModal = ({
  title,
  text,
  confirmLabel,
  danger,
  onConfirm,
  onCancel,
  children,
}) => (
  <div className="delete-confirmation-overlay">
    <div
      className="delete-confirmation-modal"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <h4>{title}</h4>
      <p>{text}</p>
      {children}
      <div className="delete-confirmation-btn-container">
        <button
          type="button"
          className="delete-confirmation-btn-cancel"
          onClick={onCancel}
        >
          Cancelar
        </button>
        <button
          type="button"
          className={`delete-confirmation-btn-confirm${danger ? " delete-confirmation-btn-confirm--danger" : ""}`}
          onClick={onConfirm}
        >
          {confirmLabel}
        </button>
      </div>
    </div>
  </div>
);

export default ConfirmModal;
