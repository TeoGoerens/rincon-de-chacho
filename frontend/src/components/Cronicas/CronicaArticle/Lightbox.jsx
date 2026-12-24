//Import React & Hooks
import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

const SWIPE_PX = 50;

/* Visor de fotos a pantalla completa: flechas, teclado y deslizar */
const Lightbox = ({ photos, index, onChange, onClose }) => {
  const dialogRef = useRef(null);
  const touchStart = useRef(null);
  const photo = photos[index];
  const many = photos.length > 1;

  const go = (step) => onChange((index + step + photos.length) % photos.length);

  // Foco al visor y sin scroll detrás; al cerrar, todo vuelve a como estaba
  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, []);

  // Las vecinas quedan listas para que pasar de foto sea instantáneo
  useEffect(() => {
    [index + 1, index - 1].forEach((i) => {
      const neighbor = photos[(i + photos.length) % photos.length];
      new Image().src = neighbor.url;
    });
  }, [index, photos]);

  const handleKeyDown = (e) => {
    if (e.key === "Escape") onClose();
    if (many && e.key === "ArrowRight") go(1);
    if (many && e.key === "ArrowLeft") go(-1);
    if (e.key === "Tab") {
      const buttons = [...dialogRef.current.querySelectorAll("button")];
      const at = buttons.indexOf(document.activeElement);
      e.preventDefault();
      buttons[
        (at + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length
      ].focus();
    }
  };

  const handleTouchEnd = (e) => {
    if (!touchStart.current || !many) return;
    const dx = e.changedTouches[0].clientX - touchStart.current.x;
    const dy = e.changedTouches[0].clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy))
      go(dx < 0 ? 1 : -1);
  };

  return createPortal(
    <div
      ref={dialogRef}
      className="crl"
      role="dialog"
      aria-modal="true"
      aria-label="Visor de fotos"
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onTouchStart={(e) => {
        touchStart.current =
          e.touches.length === 1
            ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
            : null;
      }}
      onTouchEnd={handleTouchEnd}
    >
      <img
        key={photo.url}
        className="crl-image"
        src={photo.url}
        alt={photo.caption}
      />

      <div className="crl-footer" aria-live="polite">
        {photo.caption && <p>{photo.caption}</p>}
        {many && (
          <span>
            {index + 1} / {photos.length}
          </span>
        )}
      </div>

      <button
        type="button"
        className="crl-btn crl-close"
        aria-label="Cerrar"
        onClick={onClose}
      >
        <i className="fa-solid fa-xmark"></i>
      </button>
      {many && (
        <>
          <button
            type="button"
            className="crl-btn crl-prev"
            aria-label="Foto anterior"
            onClick={() => go(-1)}
          >
            <i className="fa-solid fa-chevron-left"></i>
          </button>
          <button
            type="button"
            className="crl-btn crl-next"
            aria-label="Foto siguiente"
            onClick={() => go(1)}
          >
            <i className="fa-solid fa-chevron-right"></i>
          </button>
        </>
      )}
    </div>,
    document.body,
  );
};

export default Lightbox;
