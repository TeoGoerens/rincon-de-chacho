//Import React & Hooks
import React, { useEffect, useRef } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";

//Import CSS & styles
import "./CronicaDetailStyles.css";

//Import React Query functions
import { getUserId } from "../../../reactquery/getUserInformation";
import fetchCronicaById from "../../../reactquery/cronica/fetchCronicaById";
import fetchAllCronicas from "../../../reactquery/cronica/fetchAllCronicas";
import updateCronicaLikesById from "../../../reactquery/cronica/updateCronicaLikesById";
import updateCronicaViewsById from "../../../reactquery/cronica/updateCronicaViewsById";

//Import components
import CronicaArticle from "../CronicaArticle/CronicaArticle";
import { LikeButton, LikedBy } from "../CronicaLikes/CronicaLikes";
import SolicitadasOfYear from "../Solicitadas/SolicitadasOfYear";
import CronicaComments from "../CronicaComments/CronicaComments";

//----------------------------------------
//HELPERS
//----------------------------------------

/* Barra fina que avanza con la lectura. Escribe directo en el DOM: sin
   re-renderizar la crónica en cada scroll. */
const ReadingProgress = () => {
  const ref = useRef(null);

  useEffect(() => {
    const update = () => {
      const article = document.querySelector(".cra");
      if (!article || !ref.current) return;
      const total = article.offsetHeight - window.innerHeight;
      const done = window.scrollY - article.offsetTop;
      const progress = total > 0 ? Math.min(1, Math.max(0, done / total)) : 0;
      ref.current.style.transform = `scaleX(${progress})`;
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <div className="crd-progress" aria-hidden="true">
      <div ref={ref} />
    </div>
  );
};

/* Una vista por crónica y por sesión. Si falla, la lectura sigue igual. */
const useRegisterView = (cronica) => {
  const id = cronica?._id;
  const isPublished = cronica?.status === "published";

  useEffect(() => {
    if (!id || !isPublished) return;
    const key = `cronica-vista:${getUserId()}:${id}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    updateCronicaViewsById(id).catch(() => sessionStorage.removeItem(key));
  }, [id, isPublished]);
};

const NeighborLink = ({ cronica, label }) => (
  <Link className="crd-neighbor" to={`/cronicas/${cronica._id}`}>
    <img src={cronica.heroImage} alt="" loading="lazy" />
    <div>
      <small>
        {label} · {cronica.year}
      </small>
      <h3>{cronica.title}</h3>
    </div>
  </Link>
);

//----------------------------------------
//COMPONENT
//----------------------------------------

const CronicaDetail = () => {
  const { id } = useParams();
  const userId = getUserId();
  const queryClient = useQueryClient();
  const queryKey = ["fetchCronicaById", id];

  const { data, isLoading, isError, error } = useQuery({
    queryKey,
    queryFn: () => fetchCronicaById(id),
    retry: (count, failure) => failure.status !== 404 && count < 2,
  });
  const cronica = data?.cronica;

  const { data: listData } = useQuery({
    queryKey: ["fetchAllCronicas"],
    queryFn: fetchAllCronicas,
  });

  useRegisterView(cronica);

  // El corazón responde al instante; si el servidor falla, se deshace
  const likeMutation = useMutation({
    mutationFn: () => updateCronicaLikesById(id),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData(queryKey);
      queryClient.setQueryData(queryKey, (old) => {
        const { likes } = old.cronica;
        return {
          ...old,
          cronica: {
            ...old.cronica,
            likes: likes.includes(userId)
              ? likes.filter((user) => user !== userId)
              : [...likes, userId],
          },
        };
      });
      return { previous };
    },
    onError: (failure, _, context) => {
      queryClient.setQueryData(queryKey, context.previous);
      toast.error(failure.message);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  if (isLoading || isError) {
    return (
      <div className="crd crd--state">
        <p>{isLoading ? "Abriendo la crónica..." : error.message}</p>
        {isError && <Link to="/cronicas">Volver a crónicas</Link>}
      </div>
    );
  }

  // El listado viene del año más nuevo al más viejo
  const list = listData?.cronicas ?? [];
  const at = list.findIndex((item) => item._id === id);
  const newer = at > 0 ? list[at - 1] : null;
  const older = at !== -1 ? list[at + 1] : null;
  const likeProps = {
    likes: cronica.likes,
    liked: cronica.likes.includes(userId),
    disabled: likeMutation.isPending,
    onToggle: () => likeMutation.mutate(),
  };

  return (
    <div className="crd" key={id}>
      <ReadingProgress />
      <Link className="crd-back" to="/cronicas">
        <i className="fa-solid fa-arrow-left"></i>
        <div>Crónicas</div>
      </Link>

      <CronicaArticle cronica={cronica}>
        {cronica.status === "draft" ? (
          <div className="crd-draft">Borrador</div>
        ) : (
          <LikeButton {...likeProps} compact />
        )}
      </CronicaArticle>

      <div className="crd-like">
        <LikeButton {...likeProps} />
        <LikedBy
          likes={cronica.likes}
          users={cronica.likeUsers}
          userId={userId}
        />
        <small>
          {cronica.views} {cronica.views === 1 ? "lectura" : "lecturas"}
        </small>
      </div>

      <SolicitadasOfYear cronicaId={id} year={cronica.year} />

      <CronicaComments cronicaId={id} />

      {(older || newer) && (
        <nav className="crd-neighbors" aria-label="Otras crónicas">
          {older && <NeighborLink cronica={older} label="Crónica anterior" />}
          {newer && <NeighborLink cronica={newer} label="Crónica siguiente" />}
        </nav>
      )}
    </div>
  );
};

export default CronicaDetail;
