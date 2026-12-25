
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("../models");
const { UniqueConstraintError, ValidationError } = require("sequelize");

const Pengguna = db.Pengguna;
const RefreshToken = db.RefreshToken;

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Validasi ID pengguna
const validId = (id) => {
    const num = Number(id);

    return (
        Number.isSafeInteger(num) &&
        num > 0 &&
        num <= 2147483647
    );
};

// Membuat Access Token
const generateAccessToken = (pengguna) => {
    return jwt.sign(
        {
            id_pengguna: Number(pengguna.id_pengguna),
            role: String(pengguna.role),
            type: "access"
        },
        process.env.JWT_SECRET,
        {
            expiresIn: process.env.JWT_ACCESS_EXPIRES || "15m"
        }
    );
};

// Membuat Refresh Token
const generateRefreshToken = (pengguna) => {
    return jwt.sign(
        {
            id_pengguna: Number(pengguna.id_pengguna),
            role: String(pengguna.role),
            type: "refresh"
        },
        process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET,
        {
            expiresIn: process.env.JWT_REFRESH_EXPIRES || "7d"
        }
    );
};

// Mendaftarkan akun pembeli
exports.register = async (req, res) => {
    try {
        const { nama_pengguna, email, no_hp, password } = req.body;

        if (
            typeof nama_pengguna !== "string" ||
            !nama_pengguna.trim()
        ) {
            return res.status(400).json({
                message: "Nama pengguna wajib diisi"
            });
        }

        if (
            typeof email !== "string" ||
            !email.trim() ||
            !emailRegex.test(email.trim())
        ) {
            return res.status(400).json({
                message: "Format email tidak valid"
            });
        }

        if (
            typeof password !== "string" ||
            password.length < 8 ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                message: "Password wajib minimal 8 karakter dan maksimal 72 byte"
            });
        }

        let noHpBersih = null;

        if (no_hp !== undefined && no_hp !== null) {
            if (typeof no_hp !== "string") {
                return res.status(400).json({
                    message: "Nomor HP harus berupa teks"
                });
            }

            noHpBersih = no_hp.trim() || null;
        }

        const emailBersih = email.trim().toLowerCase();

        const emailTerdaftar = await Pengguna.findOne({
            where: { email: emailBersih }
        });

        if (emailTerdaftar) {
            return res.status(409).json({
                message: "Email sudah terdaftar"
            });
        }

        const passwordHash = await bcrypt.hash(password, 10);

        const pengguna = await Pengguna.create({
            nama_pengguna: nama_pengguna.trim(),
            email: emailBersih,
            no_hp: noHpBersih,
            password: passwordHash,
            role: "pembeli"
        });

        res.status(201).json({
            message: "Registrasi berhasil",
            data: {
                id_pengguna: pengguna.id_pengguna,
                nama_pengguna: pengguna.nama_pengguna,
                email: pengguna.email,
                no_hp: pengguna.no_hp,
                role: pengguna.role
            }
        });
    } catch (error) {
        console.error(error);

        if (error instanceof UniqueConstraintError) {
            return res.status(409).json({
                message: "Email sudah terdaftar"
            });
        }

        if (error instanceof ValidationError) {
            return res.status(400).json({
                message: "Data registrasi tidak valid"
            });
        }

        res.status(500).json({
            message: "Gagal melakukan registrasi"
        });
    }
};

// Login dan menerbitkan Access Token serta Refresh Token
exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (
            typeof email !== "string" ||
            !email.trim() ||
            typeof password !== "string" ||
            !password
        ) {
            return res.status(400).json({
                message: "Email dan password wajib diisi"
            });
        }

        const pengguna = await Pengguna.findOne({
            where: {
                email: email.trim().toLowerCase()
            }
        });

        if (!pengguna) {
            return res.status(401).json({
                message: "Email atau password salah"
            });
        }

        const passwordCocok = await bcrypt.compare(
            password,
            pengguna.password
        );

        if (!passwordCocok) {
            return res.status(401).json({
                message: "Email atau password salah"
            });
        }

        const accessToken = generateAccessToken(pengguna);
        const refreshToken = generateRefreshToken(pengguna);
        const decodedRefresh = jwt.decode(refreshToken);

        await RefreshToken.create({
            id_pengguna: Number(pengguna.id_pengguna),
            token: refreshToken,
            dicabut: false,
            tgl_kedaluwarsa: decodedRefresh && decodedRefresh.exp
                ? new Date(decodedRefresh.exp * 1000)
                : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        });

        res.status(200).json({
            message: "Login berhasil",
            data: {
                accessToken,
                refreshToken,
                pengguna: {
                    id_pengguna: Number(pengguna.id_pengguna),
                    nama_pengguna: pengguna.nama_pengguna,
                    email: pengguna.email,
                    role: String(pengguna.role)
                }
            }
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Gagal melakukan login"
        });
    }
};

// Memperbarui Access Token menggunakan Refresh Token
exports.refresh = async (req, res) => {
    try {
        const { refreshToken } = req.body;

        if (
            typeof refreshToken !== "string" ||
            !refreshToken.trim()
        ) {
            return res.status(400).json({
                message: "Refresh token wajib diisi"
            });
        }

        const tokenBersih = refreshToken.trim();

        const decoded = jwt.verify(
            tokenBersih,
            process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET
        );

        if (
            decoded.type !== "refresh" ||
            !validId(decoded.id_pengguna)
        ) {
            return res.status(401).json({
                message: "Refresh token tidak valid"
            });
        }

        const tersimpan = await RefreshToken.findOne({
            where: {
                token: tokenBersih,
                id_pengguna: Number(decoded.id_pengguna)
            }
        });

        if (!tersimpan || tersimpan.dicabut) {
            return res.status(401).json({
                message: "Refresh token tidak valid atau sudah dicabut"
            });
        }

        if (
            !tersimpan.tgl_kedaluwarsa ||
            new Date(tersimpan.tgl_kedaluwarsa) <= new Date()
        ) {
            return res.status(401).json({
                message: "Refresh token sudah kedaluwarsa"
            });
        }

        const pengguna = await Pengguna.findByPk(
            Number(decoded.id_pengguna),
            {
                attributes: ["id_pengguna", "role"]
            }
        );

        if (!pengguna || !["admin", "pembeli"].includes(pengguna.role)) {
            return res.status(401).json({
                message: "Akun pengguna tidak ditemukan"
            });
        }

        const newAccessToken = generateAccessToken(pengguna);

        res.status(200).json({
            message: "Access token berhasil diperbarui",
            data: {
                accessToken: newAccessToken
            }
        });
    } catch (error) {
        if (
            error.name === "JsonWebTokenError" ||
            error.name === "TokenExpiredError"
        ) {
            return res.status(401).json({
                message: "Refresh token tidak valid atau sudah kedaluwarsa"
            });
        }

        console.error(error);

        res.status(500).json({
            message: "Gagal memperbarui access token"
        });
    }
};

// Logout dan mencabut Refresh Token milik pengguna
exports.logout = async (req, res) => {
    try {
        if (!req.user || !validId(req.user.id_pengguna)) {
            return res.status(401).json({
                message: "Pengguna belum terautentikasi"
            });
        }

        const { refreshToken } = req.body;

        if (
            typeof refreshToken !== "string" ||
            !refreshToken.trim()
        ) {
            return res.status(400).json({
                message: "Refresh token wajib diisi"
            });
        }

        const tokenBersih = refreshToken.trim();

        const tokenTersimpan = await RefreshToken.findOne({
            where: {
                token: tokenBersih,
                id_pengguna: req.user.id_pengguna
            }
        });

        if (!tokenTersimpan || tokenTersimpan.dicabut) {
            return res.status(404).json({
                message: "Refresh token tidak ditemukan atau sudah dicabut"
            });
        }

        await tokenTersimpan.update({
            dicabut: true
        });

        res.status(200).json({
            message: "Logout berhasil"
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Gagal melakukan logout"
        });
    }
};
