
const db = require("../models");
const { Op, ValidationError, ForeignKeyConstraintError } = require("sequelize");

const Tiket = db.Tiket;
const Konser = db.Konser;

// Validasi ID (angka bulat positif, tidak melebihi batas integer PostgreSQL)
const validId = (id) => {
    return /^\d+$/.test(String(id)) && Number(id) > 0 && Number(id) <= 2147483647;
};

// Validasi harga (positif, maksimal 2 angka desimal)
const validHarga = (value) => {
    if (
        typeof value === "boolean" ||
        value === null ||
        value === undefined ||
        (typeof value === "string" && !value.trim())
    ) {
        return false;
    }

    const num = typeof value === "number" ? value : Number(String(value).trim());

    return Number.isFinite(num) &&
        num > 0 &&
        num <= 9999999999.99 &&
        Math.abs(num * 100 - Math.round(num * 100)) < 0.000001;
};

// Validasi stok (bilangan bulat non-negatif)
const validStok = (value) => {
    if (
        typeof value === "boolean" ||
        value === null ||
        value === undefined ||
        (typeof value === "string" && !value.trim())
    ) {
        return false;
    }

    const num = typeof value === "number" ? value : Number(String(value).trim());

    return Number.isInteger(num) &&
        Number.isSafeInteger(num) &&
        num >= 0 &&
        num <= 2147483647;
};

// Menampilkan semua tiket dan pencarian
exports.getAllTiket = async (req, res) => {
    try {
        const q = typeof req.query.q === "string" ? req.query.q.trim() : "";

        const tiket = await Tiket.findAll({
            where: q ? {
                [Op.or]: [
                    { jenis_tiket: { [Op.iLike]: `%${q}%` } },
                    { "$Konser.nama_konser$": { [Op.iLike]: `%${q}%` } }
                ]
            } : {},
            include: [{
                model: Konser,
                attributes: [
                    "id_konser",
                    "nama_konser",
                    "tgl_konser",
                    "lokasi"
                ]
            }],
            order: [["id_tiket", "ASC"]]
        });

        res.status(200).json({
            message: "Data tiket berhasil ditampilkan",
            data: tiket
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Gagal menampilkan data tiket"
        });
    }
};

// Menampilkan tiket berdasarkan ID
exports.getTiketById = async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: "ID tiket tidak valid"
            });
        }

        const tiket = await Tiket.findByPk(Number(req.params.id), {
            include: [{
                model: Konser,
                attributes: [
                    "id_konser",
                    "nama_konser",
                    "tgl_konser",
                    "lokasi"
                ]
            }]
        });

        if (!tiket) {
            return res.status(404).json({
                message: "Tiket tidak ditemukan"
            });
        }

        res.status(200).json({
            message: "Data tiket berhasil ditemukan",
            data: tiket
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Gagal menampilkan detail tiket"
        });
    }
};

// Menambahkan tiket
exports.createTiket = async (req, res) => {
    try {
        const { jenis_tiket, harga, stok, id_konser } = req.body;

        if (typeof jenis_tiket !== "string" || !jenis_tiket.trim()) {
            return res.status(400).json({
                message: "Jenis tiket wajib diisi"
            });
        }

        if (!validHarga(harga)) {
            return res.status(400).json({
                message: "Harga harus berupa angka lebih dari 0 dengan maksimal 2 angka desimal"
            });
        }

        if (!validStok(stok)) {
            return res.status(400).json({
                message: "Stok harus berupa bilangan bulat dan tidak boleh negatif"
            });
        }

        if (!validId(id_konser)) {
            return res.status(400).json({
                message: "ID konser tidak valid"
            });
        }

        const konser = await Konser.findByPk(Number(id_konser));

        if (!konser) {
            return res.status(404).json({
                message: "Konser tidak ditemukan"
            });
        }

        const tiket = await Tiket.create({
            jenis_tiket: jenis_tiket.trim(),
            harga: Number(harga),
            stok: Number(stok),
            id_konser: Number(id_konser)
        });

        res.status(201).json({
            message: "Tiket berhasil ditambahkan",
            data: tiket
        });
    } catch (error) {
        console.error(error);

        if (error instanceof ValidationError) {
            return res.status(400).json({
                message: "Data tiket tidak valid"
            });
        }

        if (error instanceof ForeignKeyConstraintError) {
            return res.status(400).json({
                message: "Referensi konser tidak valid"
            });
        }

        res.status(500).json({
            message: "Gagal menambahkan tiket"
        });
    }
};

// Mengubah data tiket
exports.updateTiket = async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: "ID tiket tidak valid"
            });
        }

        const tiket = await Tiket.findByPk(Number(req.params.id));

        if (!tiket) {
            return res.status(404).json({
                message: "Tiket tidak ditemukan"
            });
        }

        const { jenis_tiket, harga, stok, id_konser } = req.body;
        const dataUpdate = {};

        if (jenis_tiket !== undefined) {
            if (typeof jenis_tiket !== "string" || !jenis_tiket.trim()) {
                return res.status(400).json({
                    message: "Jenis tiket tidak boleh kosong"
                });
            }

            dataUpdate.jenis_tiket = jenis_tiket.trim();
        }

        if (harga !== undefined) {
            if (!validHarga(harga)) {
                return res.status(400).json({
                    message: "Harga harus berupa angka lebih dari 0 dengan maksimal 2 angka desimal"
                });
            }

            dataUpdate.harga = Number(harga);
        }

        if (stok !== undefined) {
            if (!validStok(stok)) {
                return res.status(400).json({
                    message: "Stok harus berupa bilangan bulat dan tidak boleh negatif"
                });
            }

            dataUpdate.stok = Number(stok);
        }

        if (id_konser !== undefined) {
            if (!validId(id_konser)) {
                return res.status(400).json({
                    message: "ID konser tidak valid"
                });
            }

            const konser = await Konser.findByPk(Number(id_konser));

            if (!konser) {
                return res.status(404).json({
                    message: "Konser tidak ditemukan"
                });
            }

            dataUpdate.id_konser = Number(id_konser);
        }

        if (Object.keys(dataUpdate).length === 0) {
            return res.status(400).json({
                message: "Tidak ada data tiket yang diperbarui"
            });
        }

        await tiket.update(dataUpdate);

        res.status(200).json({
            message: "Data tiket berhasil diperbarui",
            data: tiket
        });
    } catch (error) {
        console.error(error);

        if (error instanceof ValidationError) {
            return res.status(400).json({
                message: "Data tiket tidak valid"
            });
        }

        if (error instanceof ForeignKeyConstraintError) {
            return res.status(400).json({
                message: "Referensi konser tidak valid"
            });
        }

        res.status(500).json({
            message: "Gagal memperbarui data tiket"
        });
    }
};

// Menghapus tiket
exports.deleteTiket = async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: "ID tiket tidak valid"
            });
        }

        const tiket = await Tiket.findByPk(Number(req.params.id));

        if (!tiket) {
            return res.status(404).json({
                message: "Tiket tidak ditemukan"
            });
        }

        const jumlahDetail = await db.DetailPemesanan.count({
            where: {
                id_tiket: tiket.id_tiket
            }
        });

        if (jumlahDetail > 0) {
            return res.status(409).json({
                message: "Tiket sudah digunakan dalam pemesanan, tidak dapat dihapus"
            });
        }

        await tiket.destroy();

        res.status(200).json({
            message: "Tiket berhasil dihapus"
        });
    } catch (error) {
        console.error(error);

        if (error instanceof ForeignKeyConstraintError) {
            return res.status(409).json({
                message: "Tiket tidak dapat dihapus karena masih memiliki data terkait"
            });
        }

        res.status(500).json({
            message: "Gagal menghapus data tiket"
        });
    }
};
