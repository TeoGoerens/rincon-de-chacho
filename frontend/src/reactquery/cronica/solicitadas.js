import cronicaRequest from "./cronicaRequest";
import { getUserId } from "../getUserInformation";

/* Cada usuario ve cosas distintas (las privadas): su id va en la clave.
   Invalidar ["solicitadas"] refresca todas. */
export const solicitadaKeys = {
  all: ["solicitadas"],
  open: () => ["solicitadas", "open", getUserId()],
  people: () => ["solicitadas", "people", getUserId()],
  one: (id) => ["solicitadas", "one", id, getUserId()],
  ofCronica: (cronicaId) => ["solicitadas", "cronica", cronicaId, getUserId()],
};

const request = (method, path, data) =>
  cronicaRequest(method, `/solicitadas${path}`, data);

export const fetchOpenSolicitadas = () => request("get", "");
export const fetchSolicitadaPeople = () => request("get", "/people");
export const fetchSolicitada = (id) => request("get", `/${id}`);
export const fetchSolicitadasOfCronica = (cronicaId) =>
  request("get", `/cronica/${cronicaId}`);

export const createSolicitada = (data) => request("post", "", data);
export const updateSolicitada = (id, data) => request("put", `/${id}`, data);
export const deleteSolicitada = (id) => request("delete", `/${id}`);
export const reactToSolicitada = (id, reaction) =>
  request("put", `/${id}/reaction`, { reaction });

export const createDescargo = (id, data) =>
  request("post", `/${id}/reply`, data);
export const updateDescargo = (id, data) =>
  request("put", `/${id}/reply`, data);
