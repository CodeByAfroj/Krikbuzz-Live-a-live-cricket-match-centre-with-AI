import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";

const authRoutes = ["/login", "/signup", "/forgot-password"];
const resetPasswordPattern = /^\/reset-password\//;

const AuthGuard = ({ children }) => {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const { isAuthenticated, user } = useSelector((state) => state.auth);

    const isVerified = user?.isVerified;
    const isAuthRoute =
        authRoutes.includes(pathname) ||
        resetPasswordPattern.test(pathname);
    const isVerifyEmailRoute = pathname === "/verify-email";

    useEffect(() => {
        if (!isAuthenticated && isVerifyEmailRoute) {
            navigate("/login", { replace: true });
            return;
        }

        if (isAuthenticated && isVerified && isAuthRoute) {
            navigate("/", { replace: true });
            return;
        }

        if (isAuthenticated && !isVerified && isAuthRoute) {
            navigate("/verify-email", { replace: true });
            return;
        }

        if (isAuthenticated && isVerified && isVerifyEmailRoute) {
            navigate("/", { replace: true });
            return;
        }
    }, [isAuthenticated, isVerified, pathname, navigate, isAuthRoute, isVerifyEmailRoute]);

    if (!isAuthenticated && isVerifyEmailRoute) return null;
    if (isAuthenticated && isVerified && isAuthRoute) return null;
    if (isAuthenticated && !isVerified && isAuthRoute) return null;
    if (isAuthenticated && isVerified && isVerifyEmailRoute) return null;

    return children;
};

export default AuthGuard;
