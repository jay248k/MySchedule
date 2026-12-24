'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tables = await queryInterface.showAllTables();
    if (!tables.includes('reschedules')) {
      await queryInterface.createTable('reschedules', {
        id: {
          type: Sequelize.STRING,
          primaryKey: true,
          allowNull: false,
        },
        previousDate: {
          type: Sequelize.STRING,
          allowNull: false,
        },
        previousStartTime: {
          type: Sequelize.STRING,
          allowNull: true,
        },
        previousEndTime: {
          type: Sequelize.STRING,
          allowNull: true,
        },
        newDate: {
          type: Sequelize.STRING,
          allowNull: false,
        },
        newStartTime: {
          type: Sequelize.STRING,
          allowNull: true,
        },
        newEndTime: {
          type: Sequelize.STRING,
          allowNull: true,
        },
        reason: {
          type: Sequelize.TEXT,
          allowNull: false,
        },
        userId: {
          type: Sequelize.UUID,
          allowNull: true,
          references: {
            model: 'users',
            key: 'id',
          },
          onUpdate: 'CASCADE',
          onDelete: 'SET NULL',
        },
        createdAt: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
        updatedAt: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
      });
    }
  },

  async down(queryInterface) {
    await queryInterface.dropTable('reschedules');
  },
};
