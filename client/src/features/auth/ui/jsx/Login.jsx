import { Link } from "react-router-dom";
import { useState } from "react";

import { Mail, Lock } from "lucide-react";
import { FcGoogle } from "react-icons/fc";

import { useLogin } from "../../hooks/useAuth";
import useGoogleAuth from "../../hooks/useGoogleAuth";

import LoginStructure from "./LoginStrucutre";

import AuthHeading from "./AuthHeading";
import AuthSubHeading from "./AuthSubHeading";

import FormBox from "./FormBox";
import FormHeading from "./FormHeading";
import InputField from "./InputFeild";
import Button from "./Button";
import Separator from "./Seperator";
import AuthSwitch from "./AuthSwitch";

import styles from "../css/Login.module.css";

const Login = () => {
    const [loginRole, setLoginRole] = useState("fan");
    const [formData, setFormData] = useState({
        email: "",
        password: "",
    });

    const loginMutation = useLogin();
    const { redirectToGoogle } = useGoogleAuth();

    const handleRoleSelect = (role) => {
        setLoginRole(role);
        if (role === "admin") {
            setFormData({
                email: "admin@krikbuzz.live",
                password: "",
            });
        } else {
            setFormData({
                email: "",
                password: "",
            });
        }
    };

    const fillDemoCredentials = () => {
        if (loginRole === "admin") {
            setFormData({
                email: "admin@krikbuzz.live",
                password: "Admin@123",
            });
        } else {
            setFormData({
                email: "fan@krikbuzz.live",
                password: "Fan@123",
            });
        }
    };

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value,
        });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        loginMutation.mutate(formData);
    };

    return (
        <LoginStructure
            leftContent={
                <>
                    <AuthHeading>
                        Welcome
                        <br />
                        Back
                    </AuthHeading>

                    <AuthSubHeading>
                        Login to continue your journey with{" "}
                        <strong>Krikbuzz Live</strong>
                    </AuthSubHeading>
                </>
            }
            rightContent={
                <FormBox>
                    <FormHeading
                        title="Login"
                        subtitle="Choose your role and enter your credentials"
                    />

                    <div
                        role="group"
                        aria-label="Login role selection"
                        style={{
                            display: "grid",
                            gridTemplateColumns: "1fr 1fr",
                            gap: "8px",
                            marginBottom: "14px",
                        }}
                    >
                        <button
                            type="button"
                            onClick={() => handleRoleSelect("fan")}
                            style={{
                                padding: "10px 12px",
                                borderRadius: "10px",
                                border: loginRole === "fan" ? "2px solid #009270" : "1px solid #d1d5db",
                                background: loginRole === "fan" ? "#ecfdf5" : "#ffffff",
                                color: "#111827",
                                fontWeight: 600,
                                cursor: "pointer",
                            }}
                        >
                            Login as Fan
                        </button>
                        <button
                            type="button"
                            onClick={() => handleRoleSelect("admin")}
                            style={{
                                padding: "10px 12px",
                                borderRadius: "10px",
                                border: loginRole === "admin" ? "2px solid #009270" : "1px solid #d1d5db",
                                background: loginRole === "admin" ? "#ecfdf5" : "#ffffff",
                                color: "#111827",
                                fontWeight: 600,
                                cursor: "pointer",
                            }}
                        >
                            Login as Admin
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={fillDemoCredentials}
                        style={{
                            width: "100%",
                            padding: "8px 12px",
                            marginBottom: "14px",
                            borderRadius: "8px",
                            border: "1px dashed #009270",
                            background: "transparent",
                            color: "#009270",
                            fontSize: "0.85rem",
                            fontWeight: 600,
                            cursor: "pointer",
                        }}
                    >
                        Fill Demo {loginRole === "admin" ? "Admin" : "Fan"} Credentials
                    </button>

                    <form className={styles.form} onSubmit={handleSubmit}>
                        <InputField
                            label="Email Address"
                            type="email"
                            icon={Mail}
                            name="email"
                            placeholder="john@example.com"
                            value={formData.email}
                            onChange={handleChange}
                        />

                        <InputField
                            label="Password"
                            type="password"
                            icon={Lock}
                            name="password"
                            placeholder="Enter password"
                            value={formData.password}
                            onChange={handleChange}
                        />

                        <div className={styles.options}>
                            <div></div>

                            <Link
                                to="/forgot-password"
                                className={styles.forgot}
                            >
                                Forgot Password?
                            </Link>
                        </div>

                        <Button type="submit" disabled={loginMutation.isPending}>
                            {loginMutation.isPending ? "Logging in..." : "Login"}
                        </Button>

                        <Separator text="OR" />

                        <Button
                            variant="secondary"
                            icon={<FcGoogle size={24} />}
                            onClick={redirectToGoogle}
                            type="button"
                        >
                            Continue with Google
                        </Button>

                        <AuthSwitch
                            text="Don't have an account?"
                            linkText="Sign Up"
                            href="/signup"
                        />
                    </form>
                </FormBox>
            }
        />
    );
};

export default Login;
