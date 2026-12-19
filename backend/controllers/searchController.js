const {
  Task,
  KnowledgeItem,
  Thought,
  Goal,
  Category,
  Event,
  DailyReport,
  WorkSession,
  ScheduleDeviation,
  WorkRequest
} = require('../models');
const { Op } = require('sequelize');

exports.searchAll = async (req, res, next) => {
  try {
    const { q } = req.query;
    if (!q || q.trim().length < 2) {
      return res.json({ success: true, results: {} });
    }
    const query = q.trim();
    const userId = req.userId;

    // Define search scopes for each model strictly by userId
    const baseWhere = { userId };

    const [tasks, knowledge, thoughts, goals, categories, events, reports, workSessions, deviations, requests] = await Promise.all([
      Task.findAll({ where: { ...baseWhere, [Op.or]: [{ title: { [Op.iLike]: `%${query}%` } }, { description: { [Op.iLike]: `%${query}%` } }] }, attributes: ['id', 'title', 'date', 'status', 'priority'], limit: 10, raw: true }),
      KnowledgeItem.findAll({ where: { ...baseWhere, [Op.or]: [{ title: { [Op.iLike]: `%${query}%` } }, { content: { [Op.iLike]: `%${query}%` } }] }, attributes: ['id', 'title', 'type', 'subtopicId'], limit: 10, raw: true }),
      Thought.findAll({ where: { ...baseWhere, [Op.or]: [{ text: { [Op.iLike]: `%${query}%` } }, { category: { [Op.iLike]: `%${query}%` } }] }, attributes: ['id', 'text', 'category', 'createdAt'], limit: 10, raw: true }),
      Goal.findAll({ where: { ...baseWhere, [Op.or]: [{ title: { [Op.iLike]: `%${query}%` } }, { description: { [Op.iLike]: `%${query}%` } }] }, attributes: ['id', 'title', 'status', 'targetDate'], limit: 10, raw: true }),
      Category.findAll({ where: { ...baseWhere, [Op.or]: [{ name: { [Op.iLike]: `%${query}%` } }, { description: { [Op.iLike]: `%${query}%` } }] }, attributes: ['id', 'name', 'color'], limit: 10, raw: true }),
      Event.findAll({ where: { ...baseWhere, [Op.or]: [{ title: { [Op.iLike]: `%${query}%` } }, { description: { [Op.iLike]: `%${query}%` } }] }, attributes: ['id', 'title', 'date', 'startTime'], limit: 10, raw: true }),
      DailyReport.findAll({ where: { ...baseWhere, [Op.or]: [{ accomplishments: { [Op.iLike]: `%${query}%` } }, { highlights: { [Op.iLike]: `%${query}%` } }] }, attributes: ['id', 'date', 'title', 'hoursLogged'], limit: 10, raw: true }),
      WorkSession.findAll({ where: { ...baseWhere, [Op.or]: [{ taskTitle: { [Op.iLike]: `%${query}%` } }, { notes: { [Op.iLike]: `%${query}%` } }] }, attributes: ['id', 'taskTitle', 'date', 'durationSeconds'], limit: 10, raw: true }),
      ScheduleDeviation.findAll({ where: { ...baseWhere, [Op.or]: [{ plannedAction: { [Op.iLike]: `%${query}%` } }, { actualAction: { [Op.iLike]: `%${query}%` } }] }, attributes: ['id', 'date', 'plannedAction', 'actualAction'], limit: 10, raw: true }),
      WorkRequest.findAll({ where: { ...baseWhere, [Op.or]: [{ title: { [Op.iLike]: `%${query}%` } }, { reason: { [Op.iLike]: `%${query}%` } }] }, attributes: ['id', 'title', 'status', 'date'], limit: 10, raw: true }),
    ]);

    res.json({
      success: true,
      results: {
        tasks,
        knowledge,
        thoughts,
        goals,
        categories,
        events,
        reports,
        workSessions,
        deviations,
        requests
      }
    });
  } catch (error) {
    next(error);
  }
};
