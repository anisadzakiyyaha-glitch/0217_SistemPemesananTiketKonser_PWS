module.exports = (sequelize, DataTypes) => {
    const DetailPemesanan = sequelize.define("DetailPemesanan", {
        id_pemesanan: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            allowNull: false
        },
        id_tiket: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            allowNull: false
        },
        jumlah_tiket: {
            type: DataTypes.INTEGER,
            allowNull: false
        },
        harga_satuan: {
            type: DataTypes.DECIMAL(12, 2),
            allowNull: false
        }
    }, {
        tableName: "detail_pemesanan",
        timestamps: false
    });

    DetailPemesanan.associate = (models) => {
        DetailPemesanan.belongsTo(models.Pemesanan, {
            foreignKey: "id_pemesanan"
        });

        DetailPemesanan.belongsTo(models.Tiket, {
            foreignKey: "id_tiket"
        });
    };

    return DetailPemesanan;
};