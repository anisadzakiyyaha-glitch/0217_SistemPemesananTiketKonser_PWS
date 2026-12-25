
const jwt = require("jsonwebtoken");
const db = require("../models");

const Pengguna = db.Pengguna;

// Memeriksa Access Token dan status pengguna
const authMiddleware = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                message: "Access token tidak ditemukan"
            });
        }

        const token = authHeader.split(" ")[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (
            decoded.type !== "access" ||
            !Number.isSafeInteger(Number(decoded.id_pengguna)) ||
            Number(decoded.id_pengguna) <= 0 ||
            Number(decoded.id_pengguna) > 2147483647 ||
            !["admin", "pembeli"].includes(decoded.role)
        ) {
            return res.status(401).json({
                message: "Access token tidak valid"
            });
        }

        const pengguna = await Pengguna.findByPk(
            Number(decoded.id_pengguna),
            {
                attributes: ["id_pengguna", "role"]
            }
        );

        if (!pengguna) {
            return res.status(401).json({
                message: "Akun pengguna tidak ditemukan"
            });
        }

        req.user = {
            id_pengguna: Number(pengguna.id_pengguna),
            role: String(pengguna.role)
        };

        next();
    } catch (error) {
        if (
            error.name === "JsonWebTokenError" ||
            error.name === "TokenExpiredError"
        ) {
            return res.status(401).json({
                message: "Access token tidak valid atau sudah kedaluwarsa"
            });
        }

        console.error(error);

        return res.status(500).json({
            message: "Gagal memverifikasi pengguna"
        });
    }
};

module.exports = authMiddleware;
