import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import styles from "../css/Dashboard.module.css";

const allowedRoles = new Set(["admin", "ADMIN", "SUPER_ADMIN", "SCORER"]);
const isScorerAllowedPath = (pathname) =>
    pathname === "/dashboard/matches" || pathname.startsWith("/dashboard/scoring/");

const DashboardGuard = ({ children }) => {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const { isAuthenticated, isInitialized, user } = useSelector((state) => state.auth);
    const isAllowed = allowedRoles.has(user?.role);
    const isScorerRestricted = user?.role === "SCORER" && !isScorerAllowedPath(pathname);

    useEffect(() => {
        if (!isInitialized) return;

        if (!isAuthenticated) {
            navigate("/login", { replace: true });
            return;
        }

        if (!isAllowed) {
            navigate("/", { replace: true });
            return;
        }

        if (isScorerRestricted) {
            navigate("/dashboard/matches", { replace: true });
        }
    }, [isAllowed, isAuthenticated, isInitialized, isScorerRestricted, navigate]);

    if (!isInitialized) {
        return <div className={styles.guardState}>Checking dashboard access...</div>;
    }

    if (!isAuthenticated || !isAllowed || isScorerRestricted) {
        return null;
    }

    return children;
};

export default DashboardGuard;
