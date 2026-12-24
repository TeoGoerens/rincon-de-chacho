import axios from "axios";
import { baseURL } from "../../helpers/baseURL";
import { getUserJWT } from "../getUserInformation";

/* Request base de toda la sección Crónicas: agrega el token y convierte
   cualquier falla en un Error con mensaje presentable en un toast. */
const cronicaRequest = async (method, path = "", data, config = {}) => {
  const token = getUserJWT();
  if (!token) {
    throw new Error("Tu sesión venció. Volvé a iniciar sesión.");
  }

  try {
    const response = await axios({
      method,
      url: `${baseURL}/api/cronica${path}`,
      data,
      ...config,
      headers: { ...config.headers, Authorization: `Bearer ${token}` },
    });
    return response.data;
  } catch (error) {
    if (axios.isCancel(error)) throw error;
    const failure = new Error(
      error?.response?.data?.message ||
        (error?.request && !error?.response
          ? "No se pudo conectar con el servidor. Revisá tu conexión."
          : "Ocurrió un error inesperado"),
    );
    failure.status = error?.response?.status;
    throw failure;
  }
};

export default cronicaRequest;
