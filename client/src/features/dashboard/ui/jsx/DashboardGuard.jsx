import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import styles from "../css/Dashboard.module.css";

const allowedRoles = new Set(["admin", "ADMIN", "SUPER_ADMIN"]);

const DashboardGuard = ({ children }) => {
    const navigate = useNavigate();
    const { isAuthenticated, isInitialized, user } = useSelector((state) => state.auth);
    const isAllowed = allowedRoles.has(user?.role);

    useEffect(() => {
        if (!isInitialized) return;

        if (!isAuthenticated) {
            navigate("/login", { replace: true });
            return;
        }

        if (!isAllowed) {
            navigate("/", { replace: true });
        }
    }, [isAllowed, isAuthenticated, isInitialized, navigate]);

    if (!isInitialized) {
        return <div className={styles.guardState}>Checking dashboard access...</div>;
    }

    if (!isAuthenticated || !isAllowed) {
        return null;
    }

    return children;
};

export default DashboardGuard;
