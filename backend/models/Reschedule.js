const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Reschedule = sequelize.define(
    'Reschedule',
    {
      id: {
        type: DataTypes.STRING,
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4,
      },
      previousDate: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      previousStartTime: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      previousEndTime: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      newDate: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      newStartTime: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      newEndTime: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      reason: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      userId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: {
          model: 'users',
          key: 'id',
        },
      },
    },
    {
      tableName: 'reschedules',
      timestamps: true,
    }
  );

  Reschedule.associate = (models) => {
    Reschedule.belongsTo(models.User, {
      foreignKey: 'userId',
      as: 'user',
    });
    if (models.TaskRescheduleMapping) {
      Reschedule.hasMany(models.TaskRescheduleMapping, {
        foreignKey: 'rescheduleId',
        as: 'taskMappings',
      });
    }
  };

  return Reschedule;
};
