const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const authController = require("../controller/authController");
const penggunaController = require("../controller/penggunacontroller");
const konserController = require("../controller/konsercontroller");
const tiketController = require("../controller/tiketcontroller");
const pemesananController = require("../controller/pemesanancontroller");
const pembayaranController = require("../controller/pembayarancontroller");

const admin = roleMiddleware("admin");
const pembeli = roleMiddleware("pembeli");
 
// Pengecekan server (publik)
router.get("/health", (req, res) => {
    res.status(200).json({ message: "API TiketKonser berjalan." });
});

// Authentication
router.post("/register", authController.register);
router.post("/login", authController.login);
router.post("/refresh-token", authController.refresh);
router.post("/logout", authMiddleware, authController.logout);

// Pengguna (khusus Admin)
router.get("/pengguna", authMiddleware, admin, penggunaController.getAllPengguna);
router.get("/pengguna/:id", authMiddleware, admin, penggunaController.getPenggunaById);
router.post("/pengguna", authMiddleware, admin, penggunaController.createPengguna);
router.put("/pengguna/:id", authMiddleware, admin, penggunaController.updatePengguna);
router.delete("/pengguna/:id", authMiddleware, admin, penggunaController.deletePengguna);

// Konser (lihat: semua yang login, kelola: Admin)
router.get("/konser", authMiddleware, konserController.getAllKonser);
router.get("/konser/:id", authMiddleware, konserController.getKonserById);
router.post("/konser", authMiddleware, admin, konserController.createKonser);
router.put("/konser/:id", authMiddleware, admin, konserController.updateKonser);
router.delete("/konser/:id", authMiddleware, admin, konserController.deleteKonser);

// Tiket (lihat: semua yang login, kelola: Admin)
router.get("/tiket", authMiddleware, tiketController.getAllTiket);
router.get("/tiket/:id", authMiddleware, tiketController.getTiketById);
router.post("/tiket", authMiddleware, admin, tiketController.createTiket);
router.put("/tiket/:id", authMiddleware, admin, tiketController.updateTiket);
router.delete("/tiket/:id", authMiddleware, admin, tiketController.deleteTiket);

// Pemesanan
router.get("/pemesanan", authMiddleware, pemesananController.getAllPemesanan);
router.get("/pemesanan/:id", authMiddleware, pemesananController.getPemesananById);
router.post("/pemesanan", authMiddleware, pembeli, pemesananController.createPemesanan);
router.put("/pemesanan/:id/batal", authMiddleware, pembeli, pemesananController.cancelPemesanan);
router.put("/pemesanan/:id/status", authMiddleware, admin, pemesananController.updateStatusPemesanan);
router.delete("/pemesanan/:id", authMiddleware, admin, pemesananController.deletePemesanan);

// Pembayaran
router.get("/pembayaran", authMiddleware, pembayaranController.getAllPembayaran);
router.get("/pembayaran/:id", authMiddleware, pembayaranController.getPembayaranById);
router.post("/pembayaran", authMiddleware, pembeli, pembayaranController.createPembayaran);
router.put("/pembayaran/:id/konfirmasi", authMiddleware, admin, pembayaranController.updateStatusPembayaran);
router.delete("/pembayaran/:id", authMiddleware, admin, pembayaranController.deletePembayaran);

module.exports = router;