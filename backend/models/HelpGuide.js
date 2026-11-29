const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const HelpGuide = sequelize.define(
    'HelpGuide',
    {
      id: {
        type: DataTypes.STRING,
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4,
      },
      moduleName: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      slug: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      category: {
        type: DataTypes.STRING,
        defaultValue: 'Core',
      },
      icon: {
        type: DataTypes.STRING,
        defaultValue: 'help-circle',
      },
      color: {
        type: DataTypes.STRING,
        defaultValue: '#3B82F6',
      },
      summary: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      steps: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: [],
      },
      orderIndex: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
      },
      userId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
    },
    {
      tableName: 'help_guides',
      timestamps: true,
      indexes: [
        { fields: ['slug'] },
        { fields: ['orderIndex'] },
        { fields: ['userId'] },
      ],
    }
  );

  HelpGuide.associate = (models) => {
    if (models.User) {
      HelpGuide.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
    }
  };

  return HelpGuide;
};

