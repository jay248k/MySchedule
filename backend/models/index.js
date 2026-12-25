const { Sequelize } = require('sequelize');
const { sequelize } = require('../config/database');

// Import model definitions
const UserModel = require('./User');
const UserSessionModel = require('./UserSession');
const CategoryModel = require('./Category');
const GoalModel = require('./Goal');
const TaskModel = require('./Task');
const EventModel = require('./Event');
const DailyReportModel = require('./DailyReport');
const NotificationModel = require('./Notification');
const SettingModel = require('./Setting');
const UserProfileModel = require('./UserProfile');
const WorkSessionModel = require('./WorkSession');
const ActiveWorkSessionModel = require('./ActiveWorkSession');
const ScheduleDeviationModel = require('./ScheduleDeviation');
const WorkRequestModel = require('./WorkRequest');
const ThoughtModel = require('./Thought');
const KnowledgeItemModel = require('./KnowledgeItem');
const HabitModel = require('./Habit');
const HabitLogModel = require('./HabitLog');
const NotificationLogModel = require('./notificationlog');
const PlanModel = require('./Plan');
const SectionModel = require('./Section');
const SubsectionModel = require('./Subsection');
const TopicModel = require('./Topic');
const SubtopicModel = require('./Subtopic');
const ScreenTimeLimitModel = require('./ScreenTimeLimit');
const ScreenTimeLogModel = require('./ScreenTimeLog');
const DailyScreenTimeModel = require('./DailyScreenTime');
const HelpGuideModel = require('./HelpGuide');
const RescheduleModel = require('./Reschedule');
const TaskRescheduleMappingModel = require('./TaskRescheduleMapping');

// Initialize models
const db = {
  User: UserModel(sequelize),
  UserSession: UserSessionModel(sequelize),
  Category: CategoryModel(sequelize),
  Goal: GoalModel(sequelize),
  Task: TaskModel(sequelize),
  Event: EventModel(sequelize),
  DailyReport: DailyReportModel(sequelize),
  Notification: NotificationModel(sequelize),
  Setting: SettingModel(sequelize),
  UserProfile: UserProfileModel(sequelize),
  WorkSession: WorkSessionModel(sequelize),
  ActiveWorkSession: ActiveWorkSessionModel(sequelize),
  ScheduleDeviation: ScheduleDeviationModel(sequelize),
  WorkRequest: WorkRequestModel(sequelize),
  Thought: ThoughtModel(sequelize),
  KnowledgeItem: KnowledgeItemModel(sequelize),
  Habit: HabitModel(sequelize),
  HabitLog: HabitLogModel(sequelize),
  NotificationLog: NotificationLogModel(sequelize, Sequelize.DataTypes),
  Plan: PlanModel(sequelize),
  Section: SectionModel(sequelize),
  Subsection: SubsectionModel(sequelize),
  Topic: TopicModel(sequelize),
  Subtopic: SubtopicModel(sequelize),
  ScreenTimeLimit: ScreenTimeLimitModel(sequelize),
  ScreenTimeLog: ScreenTimeLogModel(sequelize),
  DailyScreenTime: DailyScreenTimeModel(sequelize),
  HelpGuide: HelpGuideModel(sequelize),
  Reschedule: RescheduleModel(sequelize),
  TaskRescheduleMapping: TaskRescheduleMappingModel(sequelize),
};

// Establish associations
Object.keys(db).forEach((modelName) => {
  if (db[modelName].associate) {
    db[modelName].associate(db);
  }
});

db.sequelize = sequelize;
db.Sequelize = Sequelize;

module.exports = db;

