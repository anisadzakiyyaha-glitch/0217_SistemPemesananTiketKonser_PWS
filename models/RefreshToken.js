module.exports = (sequelize, DataTypes) => {
    const RefreshToken = sequelize.define("RefreshToken", {
        id_refresh: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },
        token: {
            type: DataTypes.TEXT,
            allowNull: false
        },
        tgl_kedaluwarsa: {
            type: DataTypes.DATE,
            allowNull: false
        },
        dicabut: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false
        },
        id_pengguna: {
            type: DataTypes.INTEGER,
            allowNull: false
        }
    }, {
        tableName: "refresh_token",
        timestamps: false
    });

    RefreshToken.associate = (models) => {
        RefreshToken.belongsTo(models.Pengguna, {
            foreignKey: "id_pengguna"
        });
    };

    return RefreshToken;
};