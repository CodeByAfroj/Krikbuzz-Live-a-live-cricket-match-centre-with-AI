import { Link } from "react-router-dom";
import logo from "../../assets/images/logo.png";
import { useState } from "react";
import { useSelector } from "react-redux";
import styles from "./Navbar.module.css";
import Button from "@/features/shared/ui/jsx/Button";
import { useLogout } from "@/features/auth/hooks/useAuth";

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const { isAuthenticated, user } = useSelector((state) => state.auth);
  const logoutMutation = useLogout();

  const isAdmin = ["admin", "ADMIN", "SUPER_ADMIN"].includes(user?.role);

  return (
    <header className={styles.navbar}>
      <div className={styles.logo}>
        <img src={logo} alt="Logo" />
      </div>

      <button
        className={`${styles.menuButton} ${isOpen ? styles.open : ""}`}
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className={styles.line}></span>
        <span className={styles.line}></span>
        <span className={styles.line}></span>
      </button>

      <nav className={`${styles.links} ${isOpen ? styles.showMenu : ""}`}>
        <Link to="/">Home</Link>
        <Link to="/matches/demo">Live Demo</Link>
        <Link to="/matches">Matches</Link>
        <Link to="/series">Series</Link>
        <Link to="/teams">Teams</Link>
        <Link to="/players">Players</Link>

        <div className={styles.mobileActions}>
          {isAuthenticated ? (
            <>
              {isAdmin && (
                <Link to="/dashboard">
                  <Button variant="primary">Dashboard</Button>
                </Link>
              )}
              <Button
                variant="secondary"
                onClick={() => logoutMutation.mutate()}
              >
                Logout
              </Button>
            </>
          ) : (
            <>
              <Link to="/login">
                <Button variant="secondary">Sign In</Button>
              </Link>
              <Link to="/signup">
                <Button variant="primary">Get Started</Button>
              </Link>
            </>
          )}
        </div>
      </nav>

      <div className={styles.actions}>
        {isAuthenticated ? (
          <>
            {isAdmin && (
              <Link to="/dashboard">
                <Button variant="primary">Dashboard</Button>
              </Link>
            )}
            <Button variant="secondary" onClick={() => logoutMutation.mutate()}>
              Logout
            </Button>
          </>
        ) : (
          <>
            <Link to="/login">
              <Button variant="secondary">Sign In</Button>
            </Link>
            <Link to="/signup">
              <Button variant="primary">Get Started</Button>
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
