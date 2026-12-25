// Memeriksa peran pengguna setelah authMiddleware
const roleMiddleware = (...allowedRoles) => {
    const validRoles = allowedRoles.filter((role) =>
        ["admin", "pembeli"].includes(role)
    );

    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                message: "Pengguna belum terautentikasi"
            });
        }

        if (!validRoles.includes(req.user.role)) {
            return res.status(403).json({
                message: "Kamu tidak memiliki akses ke resource ini"
            });
        }

        next();
    };
};

module.exports = roleMiddleware;