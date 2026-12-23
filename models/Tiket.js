module.exports = (sequelize, DataTypes) => {
    const Tiket = sequelize.define("Tiket", {
        id_tiket: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },
        jenis_tiket: {
            type: DataTypes.STRING,
            allowNull: false
        },
        harga: {
            type: DataTypes.DECIMAL(12, 2),
            allowNull: false
        },
        stok: {
            type: DataTypes.INTEGER,
            allowNull: false
        },
        id_konser: {
            type: DataTypes.INTEGER,
            allowNull: false
        }
    }, {
        tableName: "tiket",
        timestamps: false
    });

    Tiket.associate = (models) => {
        Tiket.belongsTo(models.Konser, {
            foreignKey: "id_konser"
        });

        Tiket.belongsToMany(models.Pemesanan, {
            through: models.DetailPemesanan,
            foreignKey: "id_tiket",
            otherKey: "id_pemesanan"
        });
    };

    return Tiket;
};