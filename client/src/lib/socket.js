import { io } from "socket.io-client";

const apiBaseUrl =
  import.meta.env.VITE_BASE_URL || "http://localhost:5000/api";
const socketUrl =
  import.meta.env.VITE_SOCKET_URL || apiBaseUrl.replace(/\/api\/?$/, "");

let socket;

export const getSocket = () => {
  if (!socket) {
    socket = io(socketUrl, {
      autoConnect: false,
      withCredentials: true,
      transports: ["websocket", "polling"],
    });
  }

  return socket;
};

export default getSocket;
