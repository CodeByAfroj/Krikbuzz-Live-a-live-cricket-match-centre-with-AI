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
  const isScorer = user?.role === "SCORER";

  const closeMenu = () => setIsOpen(false);

  return (
    <header className={styles.navbar}>
      <Link to="/" className={styles.logo} onClick={closeMenu}>
        <img src={logo} alt="Krikbuzz Live Logo" />
      </Link>

      <button
        type="button"
        aria-label="Toggle navigation menu"
        aria-expanded={isOpen}
        className={`${styles.menuButton} ${isOpen ? styles.open : ""}`}
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className={styles.line}></span>
        <span className={styles.line}></span>
        <span className={styles.line}></span>
      </button>

      <nav className={`${styles.links} ${isOpen ? styles.showMenu : ""}`}>
        <Link to="/" onClick={closeMenu}>Home</Link>
        <Link to="/matches/demo" onClick={closeMenu}>Live Demo</Link>
        <Link to="/matches" onClick={closeMenu}>Matches</Link>
        <Link to="/series" onClick={closeMenu}>Series</Link>
        <Link to="/teams" onClick={closeMenu}>Teams</Link>
        <Link to="/players" onClick={closeMenu}>Players</Link>

        <div className={styles.mobileActions}>
          {isAuthenticated ? (
            <>
              {isAdmin && (
                <Link to="/dashboard" onClick={closeMenu}>
                  <Button variant="primary">Dashboard</Button>
                </Link>
              )}
              {isScorer && (
                <Link to="/dashboard/matches" onClick={closeMenu}>
                  <Button variant="primary">Scorer Console</Button>
                </Link>
              )}
              <Button
                variant="secondary"
                onClick={() => {
                  closeMenu();
                  logoutMutation.mutate();
                }}
              >
                Logout
              </Button>
            </>
          ) : (
            <>
              <Link to="/login" onClick={closeMenu}>
                <Button variant="secondary">Sign In</Button>
              </Link>
              <Link to="/signup" onClick={closeMenu}>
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
            {isScorer && (
              <Link to="/dashboard/matches">
                <Button variant="primary">Scorer Console</Button>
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
