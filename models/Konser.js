module.exports = (sequelize, DataTypes) => {
    const Konser = sequelize.define("Konser", {
        id_konser: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },
        nama_konser: {
            type: DataTypes.STRING,
            allowNull: false
        },
        tgl_konser: {
            type: DataTypes.DATE,
            allowNull: false
        },
        lokasi: {
            type: DataTypes.STRING,
            allowNull: false
        }
    }, {
        tableName: "konser",
        timestamps: false
    });

    Konser.associate = (models) => {
        Konser.hasMany(models.Tiket, {
            foreignKey: "id_konser"
        });
    };

    return Konser;
};