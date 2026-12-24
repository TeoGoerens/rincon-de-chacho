import React, { useLayoutEffect, useRef } from "react";

/* Escribir directamente sobre la hoja: crece con el texto, sin barra propia */
const PaperText = ({ className, value, onChange, label, ...rest }) => {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const element = ref.current;
    element.style.height = "auto";
    element.style.height = `${element.scrollHeight}px`;
  }, [value, className]);

  return (
    <textarea
      {...rest}
      ref={ref}
      rows={1}
      className={`crs-write ${className}`}
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
};

export default PaperText;
