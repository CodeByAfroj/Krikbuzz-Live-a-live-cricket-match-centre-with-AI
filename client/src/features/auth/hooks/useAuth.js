import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { toast } from "react-toastify";
import { setToken } from "@/lib/axios";
import { login, signup, logout, verifyOtp, resendOtp, forgotPassword, resetPassword } from "../api/auth.api";
import { setUser, clearUser, updateUser } from "../state/authSlice";

const ADMIN_ROLES = new Set(["admin", "ADMIN", "SUPER_ADMIN"]);
const getPostAuthRoute = (role) => {
    if (ADMIN_ROLES.has(role)) return "/dashboard";
    if (role === "SCORER") return "/dashboard/matches";
    return "/";
};

export const useLogin = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch();

    return useMutation({
        mutationFn: login,
        onSuccess: (response) => {
            const { accessToken, ...user } = response.data;
            dispatch(setUser({ user, accessToken }));
            toast.success(response.message || "Logged in successfully");
            navigate(getPostAuthRoute(user?.role));
        },
        onError: (error) => {
            toast.error(error.response?.data?.message || "Login failed");
        },
    });
};

export const useSignup = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch();

    return useMutation({
        mutationFn: signup,
        onSuccess: (response) => {
            const { accessToken, ...user } = response.data;
            dispatch(setUser({ user, accessToken }));
            toast.success(response.message || "Account created successfully");
            navigate(getPostAuthRoute(user?.role));
        },
        onError: (error) => {
            toast.error(error.response?.data?.message || "Signup failed");
        },
    });
};

export const useLogout = () => {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const dispatch = useDispatch();

    return useMutation({
        mutationFn: logout,
        onSuccess: () => {
            dispatch(clearUser());
            setToken("");
            toast.success("Logged out successfully");
            queryClient.clear();
            navigate("/login");
        },
        onError: (error) => {
            toast.error(error.response?.data?.message || "Logout failed");
        },
    });
};

export const useVerifyOtp = () => {
    const dispatch = useDispatch();

    return useMutation({
        mutationFn: verifyOtp,
        onSuccess: (response) => {
            dispatch(updateUser({ isVerified: true }));
            toast.success(response.message || "Email verified successfully");
        },
        onError: (error) => {
            toast.error(error.response?.data?.message || "Verification failed");
        },
    });
};

export const useResendOtp = () => {
    return useMutation({
        mutationFn: resendOtp,
        onSuccess: (response) => {
            toast.success(response.message || "OTP sent successfully");
        },
        onError: (error) => {
            toast.error(error.response?.data?.message || "Failed to resend OTP");
        },
    });
};

export const useForgotPassword = () => {
    return useMutation({
        mutationFn: forgotPassword,
        onSuccess: (response) => {
            toast.success(response.message || "Reset link sent successfully");
        },
        onError: (error) => {
            toast.error(error.response?.data?.message || "Failed to send reset link");
        },
    });
};

export const useResetPassword = () => {
    const navigate = useNavigate();

    return useMutation({
        mutationFn: resetPassword,
        onSuccess: (response) => {
            toast.success(response.message || "Password reset successfully");
            navigate("/login");
        },
        onError: (error) => {
            toast.error(error.response?.data?.message || "Password reset failed");
        },
    });
};
