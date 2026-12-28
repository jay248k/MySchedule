'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tableInfo = await queryInterface.describeTable('thoughts');

    if (!tableInfo.bookName) {
      await queryInterface.addColumn('thoughts', 'bookName', {
        type: Sequelize.STRING,
        allowNull: true,
      });
    }

    if (!tableInfo.author) {
      await queryInterface.addColumn('thoughts', 'author', {
        type: Sequelize.STRING,
        allowNull: true,
      });
    }
  },

  async down(queryInterface) {
    const tableInfo = await queryInterface.describeTable('thoughts');

    if (tableInfo.bookName) {
      await queryInterface.removeColumn('thoughts', 'bookName');
    }

    if (tableInfo.author) {
      await queryInterface.removeColumn('thoughts', 'author');
    }
  },
};
