import { useCallback, useRef } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { setUser } from "../state/authSlice";
import axiosInstance from "@/lib/axios";

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const ADMIN_ROLES = new Set(["admin", "ADMIN", "SUPER_ADMIN"]);

const useGoogleAuth = () => {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const pendingRoleRef = useRef(undefined);

    const handleCredentialResponse = useCallback(async (response) => {
        try {
            const { data } = await axiosInstance.post("/auth/google", {
                credential: response.credential,
                role: pendingRoleRef.current,
            });

            if (data?.data) {
                const { accessToken, ...user } = data.data;
                dispatch(setUser({ user, accessToken }));
                toast.success("Google login successful");
                navigate(
                    ADMIN_ROLES.has(user?.role)
                        ? "/dashboard"
                        : user?.role === "SCORER"
                          ? "/dashboard/matches"
                          : "/"
                );
            }
        } catch (error) {
            toast.error(error.response?.data?.message || "Google login failed");
        }
    }, [dispatch, navigate]);

    const openPopup = useCallback((role) => {
        pendingRoleRef.current = role;
        if (!GOOGLE_CLIENT_ID) {
            toast.error("Google Client ID not configured");
            return;
        }

        if (!window.google?.accounts?.id) {
            toast.error("Google auth is loading, please try again");
            return;
        }

        window.google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: handleCredentialResponse,
        });

        window.google.accounts.id.prompt();
    }, [handleCredentialResponse]);

    const redirectToGoogle = useCallback((role) => {
        const base = import.meta.env.VITE_BASE_URL || "http://localhost:5000/api";
        const query = role ? `?role=${encodeURIComponent(role)}` : "";
        window.location.href = `${base}/auth/google${query}`;
    }, []);

    return { openPopup, redirectToGoogle };
};

export default useGoogleAuth;
