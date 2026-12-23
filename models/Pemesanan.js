module.exports = (sequelize, DataTypes) => {
    const Pemesanan = sequelize.define("Pemesanan", {
        id_pemesanan: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },
        tgl_pesan: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW
        },
        status_pemesanan: {
            type: DataTypes.ENUM(
                "menunggu",
                "dikonfirmasi",
                "dibatalkan"
            ),
            allowNull: false,
            defaultValue: "menunggu"
        },
        total_harga: {
            type: DataTypes.DECIMAL(12, 2),
            allowNull: false
        },
        id_pengguna: {
            type: DataTypes.INTEGER,
            allowNull: false
        }
    }, {
        tableName: "pemesanan",
        timestamps: false
    });

    Pemesanan.associate = (models) => {
        Pemesanan.belongsTo(models.Pengguna, {
            foreignKey: "id_pengguna"
        });

        Pemesanan.belongsToMany(models.Tiket, {
            through: models.DetailPemesanan,
            foreignKey: "id_pemesanan",
            otherKey: "id_tiket"
        });

        Pemesanan.hasOne(models.Pembayaran, {
            foreignKey: "id_pemesanan"
        });
    };

    return Pemesanan;
};