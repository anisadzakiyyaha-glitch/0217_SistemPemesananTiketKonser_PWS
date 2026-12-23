module.exports = (sequelize, DataTypes) => {
    const Pembayaran = sequelize.define("Pembayaran", {
        id_pembayaran: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },
        tgl_pembayaran: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW
        },
        metode_pembayaran: {
            type: DataTypes.STRING,
            allowNull: false
        },
        status_pembayaran: {
            type: DataTypes.ENUM(
                "menunggu",
                "lunas",
                "gagal"
            ),
            allowNull: false,
            defaultValue: "menunggu"
        },
        id_pemesanan: {
            type: DataTypes.INTEGER,
            allowNull: false,
            unique: true
        }
    }, {
        tableName: "pembayaran",
        timestamps: false
    });

    Pembayaran.associate = (models) => {
        Pembayaran.belongsTo(models.Pemesanan, {
            foreignKey: "id_pemesanan"
        });
    };

    return Pembayaran;
};