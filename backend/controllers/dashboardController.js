const { Op } = require('sequelize');
const cacheManager = require('../utils/cacheManager');
const {
  Task,
  Category,
  Goal,
  Event,
  WorkSession,
  ActiveWorkSession,
  Setting,
  KnowledgeItem,
  Thought,
  DailyReport,
  ScheduleDeviation,
  WorkRequest,
  Reschedule,
  TaskRescheduleMapping,
} = require('../models');

/**
 * Build strict user-scoped filter.
 */
function buildUserWhere(req, base = {}) {
  return {
    ...base,
    userId: req.userId,
  };
}

/**
 * GET /api/dashboard/bootstrap
 * Single fast aggregated endpoint returning all core app data in 1 HTTP roundtrip.
 */
exports.getBootstrapData = async (req, res, next) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    const forceRefresh = req.query.force === '1' || req.query.force === 'true';
    const cacheKey = `dashboard_bootstrap_${req.userId}`;
    const cached = forceRefresh ? null : cacheManager.get(cacheKey);
    const userWhere = { userId: req.userId };

    if (cached) {
      // Always fetch authoritative activeWorkSession fresh from DB so timer state is never stale
      const freshActive = await ActiveWorkSession.findOne({
        where: { [Op.or]: [{ userId: req.userId }, { id: String(req.userId) }] },
        order: [['updatedAt', 'DESC']],
        raw: true,
      }).catch(() => null);
      return res.json({
        success: true,
        data: { ...cached, activeWorkSession: freshActive },
        meta: { serverTime: Date.now() },
        fromCache: true,
      });
    }

    const [
      tasks,
      categories,
      goals,
      events,
      workSessions,
      deviations,
      requests,
      reports,
      activeWorkSession,
      settingRow,
      rescheduleMappings,
    ] = await Promise.all([
      Task.findAll({ where: userWhere, order: [['date', 'DESC']], raw: true }).catch(() => []),
      Category.findAll({ where: userWhere, raw: true }).catch(() => []),
      Goal.findAll({ where: userWhere, raw: true }).catch(() => []),
      Event.findAll({ where: userWhere, order: [['date', 'ASC']], raw: true }).catch(() => []),
      WorkSession.findAll({ where: userWhere, order: [['createdAt', 'DESC']], raw: true }).catch(() => []),
      ScheduleDeviation.findAll({ where: userWhere, order: [['date', 'DESC']], raw: true }).catch(() => []),
      WorkRequest.findAll({ where: userWhere, order: [['createdAt', 'DESC']], raw: true }).catch(() => []),
      DailyReport.findAll({ where: userWhere, order: [['date', 'DESC']], raw: true }).catch(() => []),
      ActiveWorkSession.findOne({
        where: { [Op.or]: [{ userId: req.userId }, { id: String(req.userId) }] },
        order: [['updatedAt', 'DESC']],
        raw: true,
      }).catch(() => null),
      Setting.findOne({ where: userWhere, raw: true }).catch(() => null),
      TaskRescheduleMapping
        ? TaskRescheduleMapping.findAll({
            where: userWhere,
            include: [{ model: Reschedule, as: 'reschedule' }],
            order: [['createdAt', 'ASC']],
          }).catch(() => [])
        : Promise.resolve([]),
    ]);

    const toMap = new Map();
    const fromMap = new Map();
    (rescheduleMappings || []).forEach((m) => {
      const plain = typeof m.get === 'function' ? m.get({ plain: true }) : m;
      if (!toMap.has(plain.previousTaskId)) toMap.set(plain.previousTaskId, []);
      toMap.get(plain.previousTaskId).push(plain);
      if (!fromMap.has(plain.newTaskId)) fromMap.set(plain.newTaskId, []);
      fromMap.get(plain.newTaskId).push(plain);
    });

    const enrichedTasks = (tasks || []).map((t) => ({
      ...t,
      rescheduledToMappings: toMap.get(t.id) || [],
      rescheduledFromMappings: fromMap.get(t.id) || [],
    }));

    const data = {
      tasks: enrichedTasks,
      categories,
      goals,
      events,
      workSessions,
      deviations,
      requests,
      reports,
      activeWorkSession,
      settings: settingRow,
    };

    cacheManager.set(cacheKey, data, 300);

    res.json({
      success: true,
      data,
      meta: { serverTime: Date.now() },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/dashboard/summary?date=YYYY-MM-DD
 * Aggregated website-wide summary for the Executive Bento Dashboard.
 */
exports.getDashboardSummary = async (req, res, next) => {
  try {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const activeDate = req.query.date || todayStr;

    const cacheKey = `dashboard_summary_${req.userId}_${activeDate}`;
    const cached = cacheManager.get(cacheKey);
    if (cached) {
      return res.json({ success: true, data: cached, fromCache: true });
    }

    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(now.getDate() - 7);
    const sevenDaysAgoStr = `${sevenDaysAgo.getFullYear()}-${String(
      sevenDaysAgo.getMonth() + 1
    ).padStart(2, '0')}-${String(sevenDaysAgo.getDate()).padStart(2, '0')}`;

    const [
      upcomingEvents,
      todayEventsCount,
      folderCount,
      lessonCount,
      recentLessons,
      latestThoughts,
      totalThoughts,
      todayReport,
      totalReports,
      recentDeviationsCount,
      todayDeviationsCount,
      allRequests,
    ] = await Promise.all([
      Event.findAll({
        where: buildUserWhere(req, { date: { [Op.gte]: activeDate } }),
        order: [['date', 'ASC']],
        limit: 4,
      }).catch(() => []),
      Event.count({
        where: buildUserWhere(req, { date: activeDate }),
      }).catch(() => 0),
      KnowledgeItem.count({
        where: buildUserWhere(req, { type: 'folder' }),
      }).catch(() => 0),
      KnowledgeItem.count({
        where: buildUserWhere(req, { type: 'lesson' }),
      }).catch(() => 0),
      KnowledgeItem.findAll({
        where: buildUserWhere(req, { type: 'lesson' }),
        order: [['updatedAt', 'DESC']],
        limit: 3,
        attributes: ['id', 'title', 'updatedAt'],
      }).catch(() => []),
      Thought.findAll({
        where: buildUserWhere(req),
        order: [['createdAt', 'DESC']],
        limit: 5,
      }).catch(() => []),
      Thought.count({
        where: buildUserWhere(req),
      }).catch(() => 0),
      DailyReport.findOne({
        where: buildUserWhere(req, { date: activeDate }),
      }).catch(() => null),
      DailyReport.count({
        where: buildUserWhere(req),
      }).catch(() => 0),
      ScheduleDeviation.count({
        where: buildUserWhere(req, { date: { [Op.gte]: sevenDaysAgoStr } }),
      }).catch(() => 0),
      ScheduleDeviation.count({
        where: buildUserWhere(req, { date: activeDate }),
      }).catch(() => 0),
      WorkRequest.findAll({
        where: buildUserWhere(req),
        order: [['createdAt', 'DESC']],
        limit: 20,
        attributes: ['id', 'title', 'status', 'date'],
      }).catch(() => []),
    ]);

    // Pick a deterministic thought of the day based on date
    let featuredThought = null;
    if (latestThoughts.length > 0) {
      const dayNum = parseInt(activeDate.replace(/-/g, ''), 10) || 0;
      featuredThought = latestThoughts[dayNum % latestThoughts.length];
    }

    const requestStats = {
      total: allRequests.length,
      pending: allRequests.filter((r) => r.status === 'pending').length,
      rescheduled: allRequests.filter((r) => r.status === 'rescheduled').length,
      completed: allRequests.filter((r) => r.status === 'completed').length,
    };

    const summaryData = {
      date: activeDate,
      events: {
        todayCount: todayEventsCount,
        upcoming: upcomingEvents,
      },
      knowledge: {
        folders: folderCount,
        lessons: lessonCount,
        recentLessons,
      },
      thoughts: {
        total: totalThoughts,
        featured: featuredThought,
      },
      dailyReport: {
        submittedToday: Boolean(todayReport),
        totalSubmitted: totalReports,
        report: todayReport
          ? { id: todayReport.id, title: todayReport.title, hoursLogged: todayReport.hoursLogged }
          : null,
      },
      deviations: {
        today: todayDeviationsCount,
        last7Days: recentDeviationsCount,
      },
      requests: requestStats,
    };

    cacheManager.set(cacheKey, summaryData, 300);

    res.json({
      success: true,
      data: summaryData,
    });
  } catch (err) {
    next(err);
  }
};

