const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const TaskRescheduleMapping = sequelize.define(
    'TaskRescheduleMapping',
    {
      id: {
        type: DataTypes.STRING,
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4,
      },
      rescheduleId: {
        type: DataTypes.STRING,
        allowNull: false,
        references: {
          model: 'reschedules',
          key: 'id',
        },
      },
      previousTaskId: {
        type: DataTypes.STRING,
        allowNull: false,
        references: {
          model: 'tasks',
          key: 'id',
        },
      },
      newTaskId: {
        type: DataTypes.STRING,
        allowNull: false,
        references: {
          model: 'tasks',
          key: 'id',
        },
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
      tableName: 'task_reschedule_mappings',
      timestamps: true,
    }
  );

  TaskRescheduleMapping.associate = (models) => {
    TaskRescheduleMapping.belongsTo(models.Reschedule, {
      foreignKey: 'rescheduleId',
      as: 'reschedule',
    });
    TaskRescheduleMapping.belongsTo(models.Task, {
      foreignKey: 'previousTaskId',
      as: 'previousTask',
    });
    TaskRescheduleMapping.belongsTo(models.Task, {
      foreignKey: 'newTaskId',
      as: 'newTask',
    });
    TaskRescheduleMapping.belongsTo(models.User, {
      foreignKey: 'userId',
      as: 'user',
    });
  };

  return TaskRescheduleMapping;
};
