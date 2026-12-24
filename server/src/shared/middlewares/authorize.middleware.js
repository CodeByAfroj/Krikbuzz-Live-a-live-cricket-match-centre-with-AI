import Forbidden from "../errors/forbbidon.error.js";

const ADMIN_ALIASES = new Set(["admin", "ADMIN", "SUPER_ADMIN"]);

function authorize(...roles) {
    return (req, res, next) => {
        const userRole = req.user?.role;
        if (!userRole) {
            throw new Forbidden("Cannot access this resource");
        }

        if (roles.includes(userRole)) {
            return next();
        }

        if (ADMIN_ALIASES.has(userRole) && roles.some((r) => ADMIN_ALIASES.has(r))) {
            return next();
        }

        throw new Forbidden("Cannot access this resource");
    };
}

export default authorize;
