import { Link } from "react-router-dom";

import styles from "../css/AuthSwitch.module.css";

const AuthSwitch = ({
    text,
    linkText,
    href
}) => {
    return (
        <p className={styles.text}>
            {text}

            <Link
                to={href}
                className={styles.link}
            >
                {linkText}
            </Link>
        </p>
    );
};

export default AuthSwitch;