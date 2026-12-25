
const db = require("../models");
const { Op, ValidationError, ForeignKeyConstraintError } = require("sequelize");

const Konser = db.Konser;
const Tiket = db.Tiket;

// Validasi ID (angka bulat positif, tidak melebihi batas integer PostgreSQL)
const validId = (id) => {
    return /^\d+$/.test(String(id)) && Number(id) > 0 && Number(id) <= 2147483647;
};

// Validasi tanggal konser
const validTanggal = (tanggal) => {
    if (typeof tanggal !== "string") {
        return false;
    }

    const formatTanggal = /^\d{4}-\d{2}-\d{2}$/;
    const formatISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

    if (!formatTanggal.test(tanggal) && !formatISO.test(tanggal)) {
        return false;
    }

    const date = new Date(tanggal);

    return !Number.isNaN(date.getTime()) &&
        (formatISO.test(tanggal) || date.toISOString().slice(0, 10) === tanggal);
};

// Menampilkan semua konser dan pencarian
exports.getAllKonser = async (req, res) => {
    try {
        const q = typeof req.query.q === "string" ? req.query.q.trim() : "";

        const konser = await Konser.findAll({
            where: q ? {
                [Op.or]: [
                    { nama_konser: { [Op.iLike]: `%${q}%` } },
                    { lokasi: { [Op.iLike]: `%${q}%` } }
                ]
            } : {},
            order: [["tgl_konser", "ASC"]]
        });

        res.status(200).json({
            message: "Data konser berhasil ditampilkan",
            data: konser
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Gagal menampilkan data konser"
        });
    }
};

// Menampilkan konser berdasarkan ID
exports.getKonserById = async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: "ID konser tidak valid"
            });
        }

        const konser = await Konser.findByPk(Number(req.params.id), {
            include: [
                {
                    model: Tiket
                }
            ]
        });

        if (!konser) {
            return res.status(404).json({
                message: "Konser tidak ditemukan"
            });
        }

        res.status(200).json({
            message: "Data konser berhasil ditemukan",
            data: konser
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Gagal menampilkan detail konser"
        });
    }
};

// Menambahkan konser
exports.createKonser = async (req, res) => {
    try {
        const { nama_konser, tgl_konser, lokasi } = req.body;

        if (typeof nama_konser !== "string" || !nama_konser.trim()) {
            return res.status(400).json({
                message: "Nama konser wajib diisi"
            });
        }

        if (!validTanggal(tgl_konser)) {
            return res.status(400).json({
                message: "Tanggal konser tidak valid. Gunakan YYYY-MM-DD atau format ISO"
            });
        }

        if (typeof lokasi !== "string" || !lokasi.trim()) {
            return res.status(400).json({
                message: "Lokasi konser wajib diisi"
            });
        }

        const konser = await Konser.create({
            nama_konser: nama_konser.trim(),
            tgl_konser,
            lokasi: lokasi.trim()
        });

        res.status(201).json({
            message: "Konser berhasil ditambahkan",
            data: konser
        });
    } catch (error) {
        console.error(error);

        if (error instanceof ValidationError) {
            return res.status(400).json({
                message: "Data konser tidak valid"
            });
        }

        res.status(500).json({
            message: "Gagal menambahkan konser"
        });
    }
};

// Mengubah data konser
exports.updateKonser = async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: "ID konser tidak valid"
            });
        }

        const konser = await Konser.findByPk(Number(req.params.id));

        if (!konser) {
            return res.status(404).json({
                message: "Konser tidak ditemukan"
            });
        }

        const { nama_konser, tgl_konser, lokasi } = req.body;
        const dataUpdate = {};

        if (nama_konser !== undefined) {
            if (typeof nama_konser !== "string" || !nama_konser.trim()) {
                return res.status(400).json({
                    message: "Nama konser tidak valid"
                });
            }

            dataUpdate.nama_konser = nama_konser.trim();
        }

        if (tgl_konser !== undefined) {
            if (!validTanggal(tgl_konser)) {
                return res.status(400).json({
                    message: "Format tanggal konser tidak valid. Gunakan YYYY-MM-DD atau format ISO"
                });
            }

            dataUpdate.tgl_konser = tgl_konser;
        }

        if (lokasi !== undefined) {
            if (typeof lokasi !== "string" || !lokasi.trim()) {
                return res.status(400).json({
                    message: "Lokasi konser tidak valid"
                });
            }

            dataUpdate.lokasi = lokasi.trim();
        }

        if (Object.keys(dataUpdate).length === 0) {
            return res.status(400).json({
                message: "Tidak ada data konser yang diperbarui"
            });
        }

        await konser.update(dataUpdate);

        res.status(200).json({
            message: "Data konser berhasil diperbarui",
            data: konser
        });
    } catch (error) {
        console.error(error);

        if (error instanceof ValidationError) {
            return res.status(400).json({
                message: "Data konser tidak valid"
            });
        }

        res.status(500).json({
            message: "Gagal memperbarui data konser"
        });
    }
};

// Menghapus konser
exports.deleteKonser = async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: "ID konser tidak valid"
            });
        }

        const konser = await Konser.findByPk(Number(req.params.id));

        if (!konser) {
            return res.status(404).json({
                message: "Konser tidak ditemukan"
            });
        }

        const jumlahTiket = await Tiket.count({
            where: { id_konser: konser.id_konser }
        });

        if (jumlahTiket > 0) {
            return res.status(409).json({
                message: "Konser tidak dapat dihapus karena masih memiliki data tiket"
            });
        }

        await konser.destroy();

        res.status(200).json({
            message: "Konser berhasil dihapus"
        });
    } catch (error) {
        console.error(error);

        if (error instanceof ForeignKeyConstraintError) {
            return res.status(409).json({
                message: "Konser tidak dapat dihapus karena masih memiliki data terkait"
            });
        }

        res.status(500).json({
            message: "Gagal menghapus konser"
        });
    }
};
