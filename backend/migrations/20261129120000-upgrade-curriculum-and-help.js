'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // 1. Add isCompleted to topics
    const topicsTable = await queryInterface.describeTable('topics');
    if (!topicsTable.isCompleted) {
      await queryInterface.addColumn('topics', 'isCompleted', {
        type: Sequelize.BOOLEAN,
        defaultValue: false,
      });
    }

    // 2. Add parentSubtopicId and isCompleted to subtopics
    const subtopicsTable = await queryInterface.describeTable('subtopics');
    if (!subtopicsTable.parentSubtopicId) {
      await queryInterface.addColumn('subtopics', 'parentSubtopicId', {
        type: Sequelize.STRING,
        allowNull: true,
        references: {
          model: 'subtopics',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });
    }
    if (!subtopicsTable.isCompleted) {
      await queryInterface.addColumn('subtopics', 'isCompleted', {
        type: Sequelize.BOOLEAN,
        defaultValue: false,
      });
    }

    // 3. Create help_guides table
    await queryInterface.createTable('help_guides', {
      id: {
        type: Sequelize.STRING,
        primaryKey: true,
        allowNull: false,
      },
      moduleName: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      slug: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      category: {
        type: Sequelize.STRING,
        defaultValue: 'Core',
      },
      icon: {
        type: Sequelize.STRING,
        defaultValue: 'help-circle',
      },
      color: {
        type: Sequelize.STRING,
        defaultValue: '#3B82F6',
      },
      summary: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      steps: {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: [],
      },
      orderIndex: {
        type: Sequelize.INTEGER,
        defaultValue: 0,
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
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
      },
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('help_guides');
    await queryInterface.removeColumn('subtopics', 'isCompleted');
    await queryInterface.removeColumn('subtopics', 'parentSubtopicId');
    await queryInterface.removeColumn('topics', 'isCompleted');
  },
};

