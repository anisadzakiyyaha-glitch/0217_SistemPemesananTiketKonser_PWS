
const db = require("../models");
const { Op, Sequelize } = require("sequelize");

const Pemesanan = db.Pemesanan;
const Pengguna = db.Pengguna;
const Tiket = db.Tiket;
const DetailPemesanan = db.DetailPemesanan;
const Pembayaran = db.Pembayaran;

// Validasi ID (angka bulat positif, tidak melebihi batas integer PostgreSQL)
const validId = (id) => {
    return /^\d+$/.test(String(id)) && Number(id) > 0 && Number(id) <= 2147483647;
};

// Mengembalikan stok tiket
const kembalikanStok = async (id_pemesanan, transaction) => {
    const detail = await DetailPemesanan.findAll({
        where: { id_pemesanan },
        order: [["id_tiket", "ASC"]],
        transaction
    });

    for (const item of detail) {
        const tiket = await Tiket.findByPk(item.id_tiket, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (tiket) {
            await tiket.update({
                stok: Number(tiket.stok) + Number(item.jumlah_tiket)
            }, { transaction });
        }
    }
};

// Proses pembatalan pemesanan
const prosesPembatalan = async (pemesanan, transaction) => {
    if (pemesanan.status_pemesanan !== "menunggu") {
        return false;
    }

    const pembayaran = await Pembayaran.findOne({
        where: { id_pemesanan: pemesanan.id_pemesanan },
        transaction,
        lock: transaction.LOCK.UPDATE
    });

    if (pembayaran && pembayaran.status_pembayaran === "lunas") {
        return false;
    }

    await kembalikanStok(pemesanan.id_pemesanan, transaction);

    await pemesanan.update({
        status_pemesanan: "dibatalkan"
    }, { transaction });

    if (pembayaran && pembayaran.status_pembayaran === "menunggu") {
        await pembayaran.update({
            status_pembayaran: "gagal"
        }, { transaction });
    }

    return true;
};

// Menampilkan semua pemesanan dan pencarian
exports.getAllPemesanan = async (req, res) => {
    try {
        const where = {};
        const userId = Number(req.user.id_pengguna);

        // Pembeli hanya melihat pemesanannya sendiri
        if (req.user.role === "pembeli") {
            where.id_pengguna = userId;
        }

        const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
        let ids = null;

        if (q) {
            const statusText = Sequelize.cast(
                Sequelize.col("Pemesanan.status_pemesanan"),
                "TEXT"
            );

            const cocok = await Pemesanan.findAll({
                attributes: ["id_pemesanan"],
                where: {
                    ...where,
                    [Op.or]: [
                        Sequelize.where(statusText, { [Op.iLike]: `%${q}%` }),
                        { "$Pengguna.nama_pengguna$": { [Op.iLike]: `%${q}%` } },
                        { "$Pengguna.email$": { [Op.iLike]: `%${q}%` } },
                        { "$Tikets.jenis_tiket$": { [Op.iLike]: `%${q}%` } }
                    ]
                },
                include: [
                    { model: Pengguna, attributes: [] },
                    { model: Tiket, attributes: [], through: { attributes: [] } }
                ],
                raw: true
            });

            ids = [...new Set(cocok.map((item) => item.id_pemesanan))];

            if (ids.length === 0) {
                return res.status(200).json({
                    message: "Data pemesanan berhasil ditampilkan",
                    data: []
                });
            }
        }

        const pemesanan = await Pemesanan.findAll({
            where: {
                ...where,
                ...(ids ? { id_pemesanan: { [Op.in]: ids } } : {})
            },
            include: [
                {
                    model: Pengguna,
                    attributes: ["id_pengguna", "nama_pengguna", "email"]
                },
                {
                    model: Tiket,
                    through: {
                        attributes: ["jumlah_tiket", "harga_satuan"]
                    }
                },
                {
                    model: Pembayaran
                }
            ],
            order: [["tgl_pesan", "DESC"]]
        });

        res.status(200).json({
            message: "Data pemesanan berhasil ditampilkan",
            data: pemesanan
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Gagal menampilkan data pemesanan"
        });
    }
};

// Menampilkan pemesanan berdasarkan ID
exports.getPemesananById = async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: "ID pemesanan tidak valid"
            });
        }

        const pemesanan = await Pemesanan.findByPk(Number(req.params.id), {
            include: [
                {
                    model: Pengguna,
                    attributes: ["id_pengguna", "nama_pengguna", "email"]
                },
                {
                    model: Tiket,
                    through: {
                        attributes: ["jumlah_tiket", "harga_satuan"]
                    }
                },
                {
                    model: Pembayaran
                }
            ]
        });

        if (!pemesanan) {
            return res.status(404).json({
                message: "Pemesanan tidak ditemukan"
            });
        }

        if (
            req.user.role === "pembeli" &&
            Number(pemesanan.id_pengguna) !== Number(req.user.id_pengguna)
        ) {
            return res.status(403).json({
                message: "Kamu tidak memiliki akses ke pemesanan ini"
            });
        }

        res.status(200).json({
            message: "Data pemesanan berhasil ditemukan",
            data: pemesanan
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Gagal menampilkan detail pemesanan"
        });
    }
};

// Menambahkan pemesanan
exports.createPemesanan = async (req, res) => {
    const { detail_tiket } = req.body;

    if (!Array.isArray(detail_tiket) || detail_tiket.length === 0) {
        return res.status(400).json({
            message: "Detail tiket wajib diisi"
        });
    }

    // Validasi dan gabungkan tiket yang ID-nya sama
    const daftarTiket = new Map();

    for (const item of detail_tiket) {
        if (
            !item ||
            typeof item !== "object" ||
            Array.isArray(item) ||
            !validId(item.id_tiket) ||
            !Number.isInteger(item.jumlah_tiket) ||
            item.jumlah_tiket <= 0
        ) {
            return res.status(400).json({
                message: "Detail tiket tidak valid"
            });
        }

        const id = Number(item.id_tiket);
        const jumlah = (daftarTiket.get(id) || 0) + item.jumlah_tiket;

        if (!Number.isSafeInteger(jumlah)) {
            return res.status(400).json({
                message: "Jumlah tiket melebihi batas yang diperbolehkan"
            });
        }

        daftarTiket.set(id, jumlah);
    }

    let transaction;

    try {
        transaction = await db.sequelize.transaction();

        let totalHargaSen = 0;
        const detailData = [];

        // Urutkan ID agar mengurangi risiko deadlock
        const tiketTerurut = [...daftarTiket.entries()]
            .sort((a, b) => a[0] - b[0]);

        for (const [idTiket, jumlah] of tiketTerurut) {
            const tiket = await Tiket.findByPk(idTiket, {
                transaction,
                lock: transaction.LOCK.UPDATE
            });

            if (!tiket) {
                await transaction.rollback();

                return res.status(404).json({
                    message: `Tiket dengan ID ${idTiket} tidak ditemukan`
                });
            }

            if (Number(tiket.stok) < jumlah) {
                await transaction.rollback();

                return res.status(400).json({
                    message: `Stok tiket ${tiket.jenis_tiket} tidak mencukupi`
                });
            }

            const hargaDalamSen = Math.round(Number(tiket.harga) * 100);
            totalHargaSen += hargaDalamSen * jumlah;

            if (!Number.isSafeInteger(totalHargaSen)) {
                throw new Error("Total harga melebihi batas perhitungan");
            }

            detailData.push({
                id_tiket: tiket.id_tiket,
                jumlah_tiket: jumlah,
                harga_satuan: tiket.harga
            });

            await tiket.update({
                stok: Number(tiket.stok) - jumlah
            }, { transaction });
        }

        const pemesanan = await Pemesanan.create({
            id_pengguna: Number(req.user.id_pengguna),
            tgl_pesan: new Date(),
            status_pemesanan: "menunggu",
            total_harga: totalHargaSen / 100
        }, { transaction });

        for (const detail of detailData) {
            await DetailPemesanan.create({
                id_pemesanan: pemesanan.id_pemesanan,
                ...detail
            }, { transaction });
        }

        await transaction.commit();

        res.status(201).json({
            message: "Pemesanan berhasil dibuat",
            data: {
                ...pemesanan.toJSON(),
                detail_tiket: detailData
            }
        });
    } catch (error) {
        if (transaction && !transaction.finished) {
            await transaction.rollback();
        }

        console.error(error);
        res.status(500).json({
            message: "Gagal membuat pemesanan"
        });
    }
};

// Mengubah status pemesanan oleh Admin
exports.updateStatusPemesanan = async (req, res) => {
    let transaction;

    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: "ID pemesanan tidak valid"
            });
        }

        const { status_pemesanan } = req.body;

        if (status_pemesanan !== "dibatalkan") {
            return res.status(400).json({
                message: "Perubahan status hanya dapat dilakukan melalui pembatalan atau konfirmasi pembayaran"
            });
        }

        transaction = await db.sequelize.transaction();

        const pemesanan = await Pemesanan.findByPk(Number(req.params.id), {
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (!pemesanan) {
            await transaction.rollback();

            return res.status(404).json({
                message: "Pemesanan tidak ditemukan"
            });
        }

        const berhasil = await prosesPembatalan(pemesanan, transaction);

        if (!berhasil) {
            await transaction.rollback();

            return res.status(409).json({
                message: "Pemesanan tidak dapat dibatalkan"
            });
        }

        await transaction.commit();

        res.status(200).json({
            message: "Pemesanan berhasil dibatalkan",
            data: pemesanan
        });
    } catch (error) {
        if (transaction && !transaction.finished) {
            await transaction.rollback();
        }

        console.error(error);
        res.status(500).json({
            message: "Gagal mengubah status pemesanan"
        });
    }
};

// Membatalkan pemesanan oleh Pembeli
exports.cancelPemesanan = async (req, res) => {
    let transaction;

    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: "ID pemesanan tidak valid"
            });
        }

        transaction = await db.sequelize.transaction();

        const pemesanan = await Pemesanan.findByPk(Number(req.params.id), {
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (!pemesanan) {
            await transaction.rollback();

            return res.status(404).json({
                message: "Pemesanan tidak ditemukan"
            });
        }

        if (Number(pemesanan.id_pengguna) !== Number(req.user.id_pengguna)) {
            await transaction.rollback();

            return res.status(403).json({
                message: "Kamu tidak memiliki akses ke pemesanan ini"
            });
        }

        const berhasil = await prosesPembatalan(pemesanan, transaction);

        if (!berhasil) {
            await transaction.rollback();

            return res.status(409).json({
                message: "Pemesanan tidak dapat dibatalkan"
            });
        }

        await transaction.commit();

        res.status(200).json({
            message: "Pemesanan berhasil dibatalkan",
            data: pemesanan
        });
    } catch (error) {
        if (transaction && !transaction.finished) {
            await transaction.rollback();
        }

        console.error(error);
        res.status(500).json({
            message: "Gagal membatalkan pemesanan"
        });
    }
};

// Menghapus pemesanan oleh Admin
exports.deletePemesanan = async (req, res) => {
    let transaction;

    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: "ID pemesanan tidak valid"
            });
        }

        transaction = await db.sequelize.transaction();

        const pemesanan = await Pemesanan.findByPk(Number(req.params.id), {
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (!pemesanan) {
            await transaction.rollback();

            return res.status(404).json({
                message: "Pemesanan tidak ditemukan"
            });
        }

        if (pemesanan.status_pemesanan === "dikonfirmasi") {
            await transaction.rollback();

            return res.status(409).json({
                message: "Pemesanan yang sudah dikonfirmasi tidak dapat dihapus"
            });
        }

        const pembayaran = await Pembayaran.findOne({
            where: { id_pemesanan: pemesanan.id_pemesanan },
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (pembayaran && pembayaran.status_pembayaran === "lunas") {
            await transaction.rollback();

            return res.status(409).json({
                message: "Pemesanan dengan pembayaran lunas tidak dapat dihapus"
            });
        }

        // Stok dikembalikan hanya jika pesanan belum dibatalkan
        if (pemesanan.status_pemesanan === "menunggu") {
            await kembalikanStok(pemesanan.id_pemesanan, transaction);
        }

        await DetailPemesanan.destroy({
            where: { id_pemesanan: pemesanan.id_pemesanan },
            transaction
        });

        await Pembayaran.destroy({
            where: { id_pemesanan: pemesanan.id_pemesanan },
            transaction
        });

        await pemesanan.destroy({ transaction });

        await transaction.commit();

        res.status(200).json({
            message: "Pemesanan berhasil dihapus"
        });
    } catch (error) {
        if (transaction && !transaction.finished) {
            await transaction.rollback();
        }

        console.error(error);
        res.status(500).json({
            message: "Gagal menghapus pemesanan"
        });
    }
};
