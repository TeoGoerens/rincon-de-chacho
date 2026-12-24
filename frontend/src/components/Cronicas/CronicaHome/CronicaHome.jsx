//Import React & Hooks
import React, { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

//Import CSS & styles
import "./CronicaHomeStyles.css";

//Import helpers
import contentSummary, {
  plural,
} from "../../../helpers/cronicas/contentSummary";

//Import React Query functions
import fetchAllCronicas from "../../../reactquery/cronica/fetchAllCronicas";

//Import components
import SolicitadasTeaser from "../Solicitadas/SolicitadasTeaser";

//----------------------------------------
//HELPERS
//----------------------------------------

const Arrow = () => (
  <svg
    viewBox="0 0 24 24"
    width="16"
    height="16"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M5 12h14M13 6l6 6-6 6"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/* Recién publicada, la crónica encabeza la portada durante 15 días. Después
   pasa adelante lo que se está armando para la próxima. */
const STAR_MS = 15 * 24 * 60 * 60 * 1000;
const isStar = (cronica) =>
  Date.now() - new Date(cronica.publishedDate).getTime() < STAR_MS;

/* Aparece al entrar en pantalla */
const TimelineItem = ({ cronica }) => {
  const ref = useRef(null);

  useEffect(() => {
    const element = ref.current;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        element.classList.add("crh-item--visible");
        observer.disconnect();
      },
      { threshold: 0.15 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const summary = contentSummary(cronica);

  return (
    <li className="crh-item" ref={ref}>
      <span className="crh-item-year">{cronica.year}</span>
      <Link className="crh-card" to={`/cronicas/${cronica._id}`}>
        <div className="crh-card-image">
          <img
            src={cronica.heroImage}
            alt=""
            loading="lazy"
            style={{ objectPosition: `50% ${cronica.heroFocusY ?? 50}%` }}
          />
        </div>
        <div className="crh-card-body">
          <h3>{cronica.title}</h3>
          <p>{cronica.subtitle}</p>
          <div className="crh-card-footer">
            <small>{summary}</small>
            <div className="crh-cta">
              Leer <Arrow />
            </div>
          </div>
        </div>
      </Link>
    </li>
  );
};

//----------------------------------------
//COMPONENT
//----------------------------------------

const CronicaHome = () => {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["fetchAllCronicas"],
    queryFn: fetchAllCronicas,
  });

  const [latest, ...previous] = data?.cronicas ?? [];

  if (isLoading || isError) {
    return (
      <div className="crh crh--state">
        <p>{isLoading ? "Cargando crónicas..." : error.message}</p>
      </div>
    );
  }

  if (!latest) {
    return (
      <div className="crh">
        <SolicitadasTeaser />
      </div>
    );
  }

  const star = isStar(latest);

  return (
    <div className="crh">
      {!star && <SolicitadasTeaser />}

      {/* ── La última crónica: debajo del diario, asoma desde el negro ── */}
      <Link
        className={`crh-hero${star ? "" : " crh-hero--fade-in"}`}
        to={`/cronicas/${latest._id}`}>
        <img
          className="crh-hero-image"
          src={latest.heroImage}
          alt=""
          style={{ objectPosition: `50% ${latest.heroFocusY ?? 50}%` }}
        />
        <div className="crh-hero-content">
          <div className="crh-eyebrow">
            <div className="crh-eyebrow-dot" />
            La última crónica · {latest.year}
          </div>
          <h1>{latest.title}</h1>
          <p>{latest.subtitle}</p>
          <div className="crh-hero-btn">
            Leer la crónica <Arrow />
          </div>
        </div>
      </Link>

      {star && <SolicitadasTeaser />}

      {/* ── Años anteriores ── */}
      {previous.length > 0 && (
        <section className="crh-past">
          <header>
            <h2>Años anteriores</h2>
            <p>
              {plural(previous.length, "crónica", "crónicas")} para volver a
              vivir
            </p>
          </header>
          <ol className="crh-timeline">
            {previous.map((cronica) => (
              <TimelineItem key={cronica._id} cronica={cronica} />
            ))}
          </ol>
        </section>
      )}
    </div>
  );
};

export default CronicaHome;
