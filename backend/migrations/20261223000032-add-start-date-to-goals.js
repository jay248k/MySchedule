'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tableDesc = await queryInterface.describeTable('goals');
    if (!tableDesc.startDate) {
      await queryInterface.addColumn('goals', 'startDate', {
        type: Sequelize.STRING,
        allowNull: true,
      });
    }
  },

  async down(queryInterface) {
    const tableDesc = await queryInterface.describeTable('goals');
    if (tableDesc.startDate) {
      await queryInterface.removeColumn('goals', 'startDate');
    }
  },
};
