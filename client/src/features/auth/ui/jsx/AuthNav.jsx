import styles from "../css/AuthNav.module.css";

import Logo from "@/assets/images/logo.png";

const AuthNav = () => {
    return (
        <nav className={styles.nav}>
            <img
                src={Logo}
                alt="Krikbuzz Live Logo"
                className={styles.logo}
            />
        </nav>
    );
};

export default AuthNav;