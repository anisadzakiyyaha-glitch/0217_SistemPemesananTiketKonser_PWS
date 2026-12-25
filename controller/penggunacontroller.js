
const db = require("../models");
const bcrypt = require("bcrypt");
const { Op } = require("sequelize");

const Pengguna = db.Pengguna;

const roleValid = ["admin", "pembeli"];
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validId = (id) => {
    return /^\d+$/.test(String(id)) && Number(id) > 0 && Number(id) <= 2147483647;
};

const namaValid = (value) => {
    return typeof value === "string" && value.trim().length > 0;
};

const normalizeNoHp = (value) => {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== "string") return value;

    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
};

const handleError = (res, error) => {
    if (error.name === "SequelizeUniqueConstraintError") {
        return res.status(409).json({
            message: "Email sudah terdaftar"
        });
    }

    console.error(error);
    return res.status(500).json({
        message: "Terjadi kesalahan pada server"
    });
};

exports.getAllPengguna = async (req, res) => {
    try {
        const q = typeof req.query.q === "string" ? req.query.q.trim() : "";

        const pengguna = await Pengguna.findAll({
            attributes: { exclude: ["password"] },
            where: q ? {
                [Op.or]: [
                    { nama_pengguna: { [Op.iLike]: `%${q}%` } },
                    { email: { [Op.iLike]: `%${q}%` } }
                ]
            } : {},
            order: [["id_pengguna", "ASC"]]
        });

        res.status(200).json({
            message: "Data pengguna berhasil ditampilkan",
            data: pengguna
        });
    } catch (error) {
        handleError(res, error);
    }
};

exports.getPenggunaById = async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: "ID tidak valid"
            });
        }

        const pengguna = await Pengguna.findByPk(req.params.id, {
            attributes: { exclude: ["password"] }
        });

        if (!pengguna) {
            return res.status(404).json({
                message: "Pengguna tidak ditemukan"
            });
        }

        res.status(200).json({
            message: "Data pengguna berhasil ditemukan",
            data: pengguna
        });
    } catch (error) {
        handleError(res, error);
    }
};

exports.createPengguna = async (req, res) => {
    try {
        const { nama_pengguna, password, role } = req.body;
        const noHp = normalizeNoHp(req.body.no_hp);

        const email = typeof req.body.email === "string"
            ? req.body.email.trim().toLowerCase()
            : "";

        if (!namaValid(nama_pengguna) || !email || password === undefined) {
            return res.status(400).json({
                message: "Nama, email, dan password wajib diisi"
            });
        }

        if (!emailRegex.test(email)) {
            return res.status(400).json({
                message: "Format email tidak valid"
            });
        }

        if (typeof password !== "string" || password.length < 6) {
            return res.status(400).json({
                message: "Password harus berupa teks dan minimal 6 karakter"
            });
        }

        if (noHp !== undefined && noHp !== null && typeof noHp !== "string") {
            return res.status(400).json({
                message: "No HP harus berupa teks"
            });
        }

        if (role !== undefined && !roleValid.includes(role)) {
            return res.status(400).json({
                message: "Role harus admin atau pembeli"
            });
        }

        const emailExists = await Pengguna.findOne({
            where: { email }
        });

        if (emailExists) {
            return res.status(409).json({
                message: "Email sudah terdaftar"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const pengguna = await Pengguna.create({
            nama_pengguna: nama_pengguna.trim(),
            email,
            no_hp: noHp !== undefined ? noHp : null,
            password: hashedPassword,
            role: role || "pembeli"
        });

        const result = pengguna.toJSON();
        delete result.password;

        res.status(201).json({
            message: "Pengguna berhasil ditambahkan",
            data: result
        });
    } catch (error) {
        handleError(res, error);
    }
};

exports.updatePengguna = async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: "ID tidak valid"
            });
        }

        const pengguna = await Pengguna.findByPk(req.params.id);

        if (!pengguna) {
            return res.status(404).json({
                message: "Pengguna tidak ditemukan"
            });
        }

        const { nama_pengguna, password, role } = req.body;
        const noHp = normalizeNoHp(req.body.no_hp);

        const email = req.body.email !== undefined
            ? (typeof req.body.email === "string"
                ? req.body.email.trim().toLowerCase()
                : "")
            : undefined;

        if (
            req.user &&
            Number(req.user.id_pengguna) === pengguna.id_pengguna &&
            role !== undefined &&
            role !== "admin"
        ) {
            return res.status(400).json({
                message: "Admin tidak dapat mengubah role akunnya sendiri menjadi pembeli"
            });
        }

        if (nama_pengguna !== undefined && !namaValid(nama_pengguna)) {
            return res.status(400).json({
                message: "Nama tidak boleh kosong"
            });
        }

        if (email !== undefined && !emailRegex.test(email)) {
            return res.status(400).json({
                message: "Format email tidak valid"
            });
        }

        if (
            password !== undefined &&
            (typeof password !== "string" || password.length < 6)
        ) {
            return res.status(400).json({
                message: "Password harus berupa teks dan minimal 6 karakter"
            });
        }

        if (noHp !== undefined && noHp !== null && typeof noHp !== "string") {
            return res.status(400).json({
                message: "No HP harus berupa teks"
            });
        }

        if (role !== undefined && !roleValid.includes(role)) {
            return res.status(400).json({
                message: "Role harus admin atau pembeli"
            });
        }

        if (email !== undefined && email !== pengguna.email) {
            const emailExists = await Pengguna.findOne({
                where: { email }
            });

            if (emailExists) {
                return res.status(409).json({
                    message: "Email sudah digunakan"
                });
            }
        }

        const dataUpdate = {};

        if (nama_pengguna !== undefined) dataUpdate.nama_pengguna = nama_pengguna.trim();
        if (email !== undefined) dataUpdate.email = email;
        if (noHp !== undefined) dataUpdate.no_hp = noHp;
        if (role !== undefined) dataUpdate.role = role;

        if (password !== undefined) {
            dataUpdate.password = await bcrypt.hash(password, 10);
        }

        await db.sequelize.transaction(async (t) => {
            await pengguna.update(dataUpdate, { transaction: t });

            if (password !== undefined) {
                await db.RefreshToken.update(
                    { dicabut: true },
                    {
                        where: { id_pengguna: pengguna.id_pengguna },
                        transaction: t
                    }
                );
            }
        });

        const result = pengguna.toJSON();
        delete result.password;

        res.status(200).json({
            message: "Data pengguna berhasil diperbarui",
            data: result
        });
    } catch (error) {
        handleError(res, error);
    }
};

exports.deletePengguna = async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: "ID tidak valid"
            });
        }

        const pengguna = await Pengguna.findByPk(req.params.id);

        if (!pengguna) {
            return res.status(404).json({
                message: "Pengguna tidak ditemukan"
            });
        }

        if (
            req.user &&
            Number(req.user.id_pengguna) === pengguna.id_pengguna
        ) {
            return res.status(400).json({
                message: "Admin tidak dapat menghapus akunnya sendiri"
            });
        }

        const jumlahPemesanan = await db.Pemesanan.count({
            where: {
                id_pengguna: pengguna.id_pengguna
            }
        });

        if (jumlahPemesanan > 0) {
            return res.status(409).json({
                message: "Pengguna masih memiliki pemesanan, tidak dapat dihapus"
            });
        }

        await db.sequelize.transaction(async (t) => {
            await db.RefreshToken.destroy({
                where: {
                    id_pengguna: pengguna.id_pengguna
                },
                transaction: t
            });

            await pengguna.destroy({
                transaction: t
            });
        });

        res.status(200).json({
            message: "Pengguna berhasil dihapus"
        });
    } catch (error) {
        handleError(res, error);
    }
};
