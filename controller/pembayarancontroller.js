const db = require("../models");
const { Op, Sequelize, UniqueConstraintError, ValidationError } = require("sequelize");

const Pembayaran = db.Pembayaran;
const Pemesanan = db.Pemesanan;
const Pengguna = db.Pengguna;

// Memeriksa apakah ID berupa bilangan bulat positif dalam rentang integer PostgreSQL
const validId = (id) => {
    return /^\d+$/.test(String(id)) &&
        Number(id) > 0 &&
        Number(id) <= 2147483647;
};

// Mengambil daftar pembayaran; pembeli dibatasi pada pemesanan miliknya dan dapat difilter dengan query ?q=
exports.getAllPembayaran = async (req, res) => {
    try {
        const wherePemesanan = {};

        if (req.user && req.user.role === "pembeli") {
            wherePemesanan.id_pengguna = Number(req.user.id_pengguna);
        }

        const q = typeof req.query.q === "string" ? req.query.q.trim() : "";

        const pembayaran = await Pembayaran.findAll({
            where: q ? {
                [Op.or]: [
                    { metode_pembayaran: { [Op.iLike]: `%${q}%` } },
                    // Cast ENUM ke TEXT agar pencarian iLike dapat mencocokkan nilai status pembayaran
                    Sequelize.where(
                        Sequelize.cast(Sequelize.col("Pembayaran.status_pembayaran"), "TEXT"),
                        { [Op.iLike]: `%${q}%` }
                    )
                ]
            } : {},
            include: [{
                model: Pemesanan,
                where: wherePemesanan,
                required: Boolean(req.user && req.user.role === "pembeli"),
                include: [{
                    model: Pengguna,
                    attributes: ["id_pengguna", "nama_pengguna", "email"]
                }]
            }],
            order: [["id_pembayaran", "DESC"]]
        });

        res.status(200).json({
            message: "Data pembayaran berhasil ditampilkan",
            data: pembayaran
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Gagal menampilkan data pembayaran"
        });
    }
};

// Mengambil detail pembayaran berdasarkan ID dan memverifikasi hak akses pemilik jika peran pembeli
exports.getPembayaranById = async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: "ID pembayaran tidak valid"
            });
        }

        const pembayaran = await Pembayaran.findByPk(Number(req.params.id), {
            include: [{
                model: Pemesanan,
                include: [{
                    model: Pengguna,
                    attributes: ["id_pengguna", "nama_pengguna", "email"]
                }]
            }]
        });

        if (!pembayaran) {
            return res.status(404).json({
                message: "Pembayaran tidak ditemukan"
            });
        }

        if (
            req.user &&
            req.user.role === "pembeli" &&
            pembayaran.Pemesanan &&
            Number(pembayaran.Pemesanan.id_pengguna) !== Number(req.user.id_pengguna)
        ) {
            return res.status(403).json({
                message: "Kamu tidak memiliki akses ke pembayaran ini"
            });
        }

        res.status(200).json({
            message: "Data pembayaran berhasil ditemukan",
            data: pembayaran
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Gagal menampilkan detail pembayaran"
        });
    }
};

// Membuat pembayaran baru untuk pemesanan berstatus "menunggu", atau mengajukan ulang jika sebelumnya "gagal"
exports.createPembayaran = async (req, res) => {
    let transaction;

    try {
        const { id_pemesanan, metode_pembayaran } = req.body;

        if (!validId(id_pemesanan)) {
            return res.status(400).json({
                message: "ID pemesanan tidak valid"
            });
        }

        if (typeof metode_pembayaran !== "string" || !metode_pembayaran.trim()) {
            return res.status(400).json({
                message: "Metode pembayaran wajib diisi"
            });
        }

        transaction = await db.sequelize.transaction();

        // Kunci baris pemesanan agar status dan kepemilikan tidak berubah saat transaksi berlangsung
        const pemesanan = await Pemesanan.findByPk(Number(id_pemesanan), {
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (!pemesanan) {
            await transaction.rollback();
            return res.status(404).json({
                message: "Pemesanan tidak ditemukan"
            });
        }

        if (
            req.user &&
            req.user.role === "pembeli" &&
            Number(pemesanan.id_pengguna) !== Number(req.user.id_pengguna)
        ) {
            await transaction.rollback();
            return res.status(403).json({
                message: "Kamu tidak memiliki akses untuk membayar pemesanan ini"
            });
        }

        if (pemesanan.status_pemesanan !== "menunggu") {
            await transaction.rollback();
            return res.status(409).json({
                message: "Pemesanan tidak dapat dibayar karena statusnya bukan menunggu"
            });
        }

        const pembayaranExists = await Pembayaran.findOne({
            where: { id_pemesanan: pemesanan.id_pemesanan },
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (pembayaranExists) {
            if (pembayaranExists.status_pembayaran !== "gagal") {
                await transaction.rollback();
                return res.status(409).json({
                    message: "Pemesanan sudah memiliki pembayaran yang aktif"
                });
            }

            // Kembalikan pembayaran yang gagal ke status "menunggu" dengan metode dan waktu terbaru
            await pembayaranExists.update({
                metode_pembayaran: metode_pembayaran.trim(),
                tgl_pembayaran: new Date(),
                status_pembayaran: "menunggu"
            }, { transaction });

            await transaction.commit();

            return res.status(200).json({
                message: "Pembayaran gagal berhasil diajukan kembali",
                data: pembayaranExists
            });
        }

        const pembayaran = await Pembayaran.create({
            id_pemesanan: pemesanan.id_pemesanan,
            metode_pembayaran: metode_pembayaran.trim(),
            tgl_pembayaran: new Date(),
            status_pembayaran: "menunggu"
        }, { transaction });

        await transaction.commit();

        res.status(201).json({
            message: "Data pembayaran berhasil dibuat",
            data: pembayaran
        });
    } catch (error) {
        if (transaction && !transaction.finished) {
            await transaction.rollback();
        }

        console.error(error);

        if (error instanceof UniqueConstraintError) {
            return res.status(409).json({
                message: "Pemesanan sudah memiliki data pembayaran"
            });
        }

        if (error instanceof ValidationError) {
            return res.status(400).json({
                message: "Data pembayaran tidak valid"
            });
        }

        res.status(500).json({
            message: "Gagal membuat data pembayaran"
        });
    }
};

// Memperbarui status pembayaran ("lunas" atau "gagal") dan mengubah pemesanan menjadi "dikonfirmasi" jika lunas
exports.updateStatusPembayaran = async (req, res) => {
    let transaction;

    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: "ID pembayaran tidak valid"
            });
        }

        const { status_pembayaran } = req.body;

        if (!["lunas", "gagal"].includes(status_pembayaran)) {
            return res.status(400).json({
                message: "Status pembayaran baru harus lunas atau gagal"
            });
        }

        transaction = await db.sequelize.transaction();

        const pembayaranAwal = await Pembayaran.findByPk(Number(req.params.id), {
            transaction
        });

        if (!pembayaranAwal) {
            await transaction.rollback();
            return res.status(404).json({
                message: "Pembayaran tidak ditemukan"
            });
        }

        // Kunci Pemesanan terlebih dahulu sebelum mengunci Pembayaran untuk menjaga urutan kunci antar transaksi
        const pemesanan = await Pemesanan.findByPk(pembayaranAwal.id_pemesanan, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (!pemesanan) {
            await transaction.rollback();
            return res.status(404).json({
                message: "Pemesanan terkait tidak ditemukan"
            });
        }

        const pembayaran = await Pembayaran.findByPk(Number(req.params.id), {
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (!pembayaran) {
            await transaction.rollback();
            return res.status(404).json({
                message: "Pembayaran tidak ditemukan"
            });
        }

        if (
            pembayaran.status_pembayaran !== "menunggu" ||
            pemesanan.status_pemesanan !== "menunggu"
        ) {
            await transaction.rollback();
            return res.status(409).json({
                message: "Status pembayaran tidak dapat diubah karena transaksi sudah diproses atau dibatalkan"
            });
        }

        await pembayaran.update({
            status_pembayaran,
            tgl_pembayaran: new Date()
        }, { transaction });

        if (status_pembayaran === "lunas") {
            await pemesanan.update({
                status_pemesanan: "dikonfirmasi"
            }, { transaction });
        }

        await transaction.commit();

        res.status(200).json({
            message: "Status pembayaran berhasil diperbarui",
            data: pembayaran
        });
    } catch (error) {
        if (transaction && !transaction.finished) {
            await transaction.rollback();
        }

        console.error(error);
        res.status(500).json({
            message: "Gagal memperbarui status pembayaran"
        });
    }
};

// Menghapus pembayaran yang belum lunas dan pemesanan terkaitnya belum terkonfirmasi
exports.deletePembayaran = async (req, res) => {
    let transaction;

    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: "ID pembayaran tidak valid"
            });
        }

        transaction = await db.sequelize.transaction();

        const pembayaranAwal = await Pembayaran.findByPk(Number(req.params.id), {
            transaction
        });

        if (!pembayaranAwal) {
            await transaction.rollback();
            return res.status(404).json({
                message: "Pembayaran tidak ditemukan"
            });
        }

        // Kunci Pemesanan terlebih dahulu sebelum mengunci Pembayaran agar konsisten dengan updateStatusPembayaran
        const pemesanan = await Pemesanan.findByPk(pembayaranAwal.id_pemesanan, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (!pemesanan) {
            await transaction.rollback();
            return res.status(404).json({
                message: "Pemesanan terkait tidak ditemukan"
            });
        }

        const pembayaran = await Pembayaran.findByPk(Number(req.params.id), {
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (!pembayaran) {
            await transaction.rollback();
            return res.status(404).json({
                message: "Pembayaran tidak ditemukan"
            });
        }

        if (
            pembayaran.status_pembayaran === "lunas" ||
            pemesanan.status_pemesanan === "dikonfirmasi"
        ) {
            await transaction.rollback();
            return res.status(409).json({
                message: "Pembayaran yang sudah lunas atau dikonfirmasi tidak dapat dihapus"
            });
        }

        await pembayaran.destroy({ transaction });

        await transaction.commit();

        res.status(200).json({
            message: "Pembayaran berhasil dihapus"
        });
    } catch (error) {
        if (transaction && !transaction.finished) {
            await transaction.rollback();
        }

        console.error(error);
        res.status(500).json({
            message: "Gagal menghapus pembayaran"
        });
    }
};