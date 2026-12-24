import axios from "axios";

let token = "";

const setToken = (newToken) => {
  token = newToken;
};

const getToken = () => token;

const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_BASE_URL || "http://localhost:5000/api",
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

axiosInstance.interceptors.request.use((config) => {
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

axiosInstance.interceptors.response.use(
  (response) => {
    const accessToken = response.data?.data?.accessToken;

    if (accessToken) {
      setToken(accessToken);
    }

    return response;
  },

  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status !== 401 || originalRequest._retry) {
      return Promise.reject(error);
    }

    if (originalRequest.url === "/auth/refresh" || originalRequest.url === "/auth/me") {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const { data } = await axiosInstance.post("/auth/refresh", {});

      setToken(data.data.accessToken);

      return axiosInstance(originalRequest);
    } catch (err) {
      return Promise.reject(err);
    }
  },
);

export { getToken, setToken };

export default axiosInstance;
