module.exports = (sequelize, DataTypes) => {
    const Pengguna = sequelize.define("Pengguna", {
        id_pengguna: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },
        nama_pengguna: {
            type: DataTypes.STRING,
            allowNull: false
        },
        email: {
            type: DataTypes.STRING,
            allowNull: false,
            unique: true
        },
        no_hp: {
            type: DataTypes.STRING,
            allowNull: true
        },
        password: {
            type: DataTypes.STRING,
            allowNull: false
        },
        role: {
            type: DataTypes.ENUM("admin", "pembeli"),
            allowNull: false,
            defaultValue: "pembeli"
        }
    }, {
        tableName: "pengguna",
        timestamps: false
    });

    Pengguna.associate = (models) => {
        Pengguna.hasMany(models.RefreshToken, {
            foreignKey: "id_pengguna"
        });

        Pengguna.hasMany(models.Pemesanan, {
            foreignKey: "id_pengguna"
        });
    };

    return Pengguna;
};