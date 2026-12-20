const { WorkSession, ActiveWorkSession, Task, Category, sequelize } = require('../models');
const { Op } = require('sequelize');
const cacheManager = require('../utils/cacheManager');

function setNoCacheHeaders(res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
}

function invalidateUserTimerCaches(userId) {
  cacheManager.invalidateWorkSessions(userId);
  cacheManager.invalidateDashboard(userId);
  if (userId) {
    cacheManager.del(`work_sessions_active_${userId}`);
  }
}

// GET /api/work-sessions/active (NEVER cached - always authoritative DB state)
exports.getActiveWorkSession = async (req, res, next) => {
  try {
    setNoCacheHeaders(res);
    const userId = req.userId;

    const [active, latestSession] = await Promise.all([
      ActiveWorkSession.findOne({
        where: { [Op.or]: [{ userId }, { id: String(userId) }] },
        order: [['updatedAt', 'DESC']],
        raw: true,
      }),
      WorkSession.findOne({
        where: { userId },
        order: [['createdAt', 'DESC']],
        attributes: ['id'],
        raw: true,
      }).catch(() => null),
    ]);

    res.json({
      success: true,
      data: active || null,
      meta: {
        latestSessionId: latestSession ? latestSession.id : null,
        serverTime: Date.now(),
      },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/work-sessions/active
exports.setActiveWorkSession = async (req, res, next) => {
  try {
    setNoCacheHeaders(res);
    const userId = req.userId;
    const sessionKey = String(userId);
    const serverNow = Date.now();

    const {
      isRunning,
      startTimestamp,
      startTime,
      date,
      taskId,
      taskTitle,
      baseAccumulatedSeconds,
      status,
      lastPausedTimestamp,
      lastPauseReason,
      lastPauseRemarks,
    } = req.body || {};

    const runningBool = Boolean(isRunning);

    const active = await sequelize.transaction(async (t) => {
      // Find existing row for this user (including any legacy 'default' row owned by this user)
      const existingRows = await ActiveWorkSession.findAll({
        where: { [Op.or]: [{ userId }, { id: sessionKey }] },
        order: [['updatedAt', 'DESC']],
        transaction: t,
      });

      const primary = existingRows.find((r) => r.id === sessionKey) || existingRows[0] || null;

      // Remove any duplicate rows for this user so strictly 1 authoritative row exists
      const duplicateIds = existingRows
        .filter((r) => r.id !== sessionKey)
        .map((r) => r.id);
      if (duplicateIds.length > 0) {
        await ActiveWorkSession.destroy({
          where: { id: duplicateIds },
          transaction: t,
        });
      }

      // If a session is already running for this user, return it idempotently without overwriting its start timestamp or metadata
      if (runningBool && primary && primary.isRunning && primary.startTimestamp) {
        return primary;
      }

      // Use authoritative server timestamp on start/resume so Web & Mobile never suffer clock skew
      const authoritativeStartTs = runningBool ? serverNow : (startTimestamp ? Number(startTimestamp) : null);

      const payload = {
        id: sessionKey,
        userId,
        isRunning: runningBool,
        startTimestamp: authoritativeStartTs,
        startTime: startTime || (runningBool ? new Date(authoritativeStartTs).toISOString() : null),
        date: date || null,
        taskId: taskId || null,
        taskTitle: taskTitle || null,
        baseAccumulatedSeconds: Number(baseAccumulatedSeconds) || 0,
        status: status || (runningBool ? 'running' : 'stopped'),
        lastPausedTimestamp: lastPausedTimestamp ? Number(lastPausedTimestamp) : null,
        lastPauseReason: lastPauseReason || null,
        lastPauseRemarks: lastPauseRemarks || null,
      };

      if (primary && primary.id === sessionKey) {
        await primary.update(payload, { transaction: t });
        return primary;
      }

      const [upserted] = await ActiveWorkSession.upsert(payload, { transaction: t, returning: true });
      return upserted || (await ActiveWorkSession.findByPk(sessionKey, { transaction: t }));
    });

    invalidateUserTimerCaches(userId);

    res.json({
      success: true,
      message: 'Active work session synchronized',
      data: active ? active.toJSON() : null,
      meta: { serverTime: Date.now() },
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/work-sessions/active
exports.clearActiveWorkSession = async (req, res, next) => {
  try {
    setNoCacheHeaders(res);
    const userId = req.userId;
    const sessionKey = String(userId);
    const clearPayload = {
      isRunning: false,
      status: 'stopped',
      startTimestamp: null,
      startTime: null,
      baseAccumulatedSeconds: 0,
      lastPausedTimestamp: null,
    };

    await sequelize.transaction(async (t) => {
      await ActiveWorkSession.update(clearPayload, {
        where: { [Op.or]: [{ userId }, { id: sessionKey }] },
        transaction: t,
      });
    });

    invalidateUserTimerCaches(userId);

    res.json({
      success: true,
      message: 'Active work session cleared',
      data: null,
      meta: { serverTime: Date.now() },
    });
  } catch (error) {
    next(error);
  }
};

exports.getAllWorkSessions = async (req, res, next) => {
  try {
    const cacheKey = `work_sessions_${req.userId || 'public'}_${JSON.stringify(req.query)}`;
    const cached = cacheManager.get(cacheKey);
    if (cached) {
      return res.json({ ...cached, fromCache: true });
    }

    const where = {};
    const { date } = req.query;

    if (date) {
      where.date = date;
    }
    if (req.userId) {
      where.userId = req.userId;
    }

    const limit = req.query.limit || req.query.take ? parseInt(req.query.limit || req.query.take, 10) : undefined;
    const offset = req.query.offset || req.query.skip ? parseInt(req.query.offset || req.query.skip, 10) : undefined;
    const hasPagination = (limit !== undefined && !isNaN(limit)) || (offset !== undefined && !isNaN(offset));

    const findOptions = {
      where,
      order: [['createdAt', 'DESC']],
      include: Task ? [{
        model: Task,
        as: 'task',
        attributes: ['id', 'title', 'categoryId', 'priority'],
        include: Category ? [{ model: Category, as: 'category', attributes: ['id', 'name', 'color'] }] : [],
      }] : [],
      ...(limit !== undefined && !isNaN(limit) && { limit }),
      ...(offset !== undefined && !isNaN(offset) && { offset }),
    };

    let total;
    let sessions;
    if (hasPagination) {
      const result = await WorkSession.findAndCountAll({ ...findOptions, distinct: true });
      total = result.count;
      sessions = result.rows;
    } else {
      sessions = await WorkSession.findAll(findOptions);
      total = sessions.length;
    }

    const payload = {
      success: true,
      count: sessions.length,
      total,
      data: sessions,
    };
    cacheManager.set(cacheKey, payload, 300);
    res.json(payload);
  } catch (error) {
    next(error);
  }
};

exports.getWorkSessionById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const session = await WorkSession.findByPk(id, {
      include: Task ? [{
        model: Task,
        as: 'task',
        attributes: ['id', 'title', 'categoryId', 'priority'],
        include: Category ? [{ model: Category, as: 'category', attributes: ['id', 'name', 'color'] }] : [],
      }] : [],
    });

    if (!session) {
      return res.status(404).json({ success: false, message: 'Work session not found' });
    }

    res.json({ success: true, data: session });
  } catch (error) {
    next(error);
  }
};

exports.createWorkSession = async (req, res, next) => {
  try {
    const {
      id,
      date,
      startTime,
      endTime,
      durationSeconds,
      stopReason,
      notes,
      taskId,
      taskTitle,
    } = req.body;

    if (!date || !startTime) {
      return res.status(400).json({
        success: false,
        message: 'Date and startTime are required to log a work session',
      });
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date format. Expected YYYY-MM-DD.',
      });
    }

    if (durationSeconds !== undefined && (isNaN(durationSeconds) || Number(durationSeconds) < 0)) {
      return res.status(400).json({
        success: false,
        message: 'durationSeconds must be a non-negative number',
      });
    }

    const sessionId = id || `session-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const userId = req.userId || req.body.userId || null;

    if (id) {
      const existing = await WorkSession.findOne({ where: { id: sessionId } });
      if (existing) {
        return res.status(200).json({
          success: true,
          message: 'Work session already recorded',
          data: existing,
          meta: { serverTime: Date.now() },
        });
      }
    }
    let resolvedTaskId = null;
    if (taskId && String(taskId).trim() !== '' && taskId !== 'none') {
      resolvedTaskId = String(taskId).trim();
    }

    const newSession = await sequelize.transaction(async (t) => {
      const created = await WorkSession.create(
        {
          id: sessionId,
          date,
          startTime,
          endTime: endTime || null,
          durationSeconds: Number(durationSeconds) || 0,
          stopReason: stopReason || 'Finished Work',
          notes: notes || '',
          taskId: resolvedTaskId,
          taskTitle: taskTitle || null,
          userId,
        },
        { transaction: t }
      );

      // Atomically clear active session when a work session is logged/completed
      const clearPayload = {
        isRunning: false,
        status: 'stopped',
        startTimestamp: null,
        startTime: null,
        baseAccumulatedSeconds: 0,
        lastPausedTimestamp: null,
      };
      if (userId) {
        await ActiveWorkSession.update(clearPayload, {
          where: { [Op.or]: [{ userId }, { id: String(userId) }] },
          transaction: t,
        });
      }
      return created;
    });

    invalidateUserTimerCaches(userId);

    res.status(201).json({
      success: true,
      message: 'Work session recorded successfully',
      data: newSession,
      meta: { serverTime: Date.now() },
    });
  } catch (error) {
    next(error);
  }
};

exports.updateWorkSession = async (req, res, next) => {
  try {
    const { id } = req.params;
    const where = { id };
    if (req.userId) {
      where.userId = req.userId;
    }
    const session = await WorkSession.findOne({ where });

    if (!session) {
      return res.status(404).json({ success: false, message: 'Work session not found' });
    }

    const {
      date,
      startTime,
      endTime,
      durationSeconds,
      stopReason,
      notes,
      taskId,
      taskTitle,
    } = req.body;

    let resolvedTaskId = session.taskId;
    if (taskId !== undefined) {
      resolvedTaskId = (taskId && String(taskId).trim() !== '' && taskId !== 'none') ? String(taskId).trim() : null;
    }

    await session.update({
      ...(date !== undefined && { date }),
      ...(startTime !== undefined && { startTime }),
      ...(endTime !== undefined && { endTime }),
      ...(durationSeconds !== undefined && { durationSeconds: Number(durationSeconds) }),
      ...(stopReason !== undefined && { stopReason }),
      ...(notes !== undefined && { notes }),
      ...(taskId !== undefined && { taskId: resolvedTaskId }),
      ...(taskTitle !== undefined && { taskTitle }),
      ...(session.userId === null && req.userId ? { userId: req.userId } : {}),
    });

    invalidateUserTimerCaches(req.userId);

    res.json({
      success: true,
      message: 'Work session updated successfully',
      data: session,
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteWorkSession = async (req, res, next) => {
  try {
    const { id } = req.params;
    const where = { id };
    if (req.userId) {
      where.userId = req.userId;
    }
    const session = await WorkSession.findOne({ where });

    if (!session) {
      return res.status(404).json({ success: false, message: 'Work session not found' });
    }

    await session.destroy();
    invalidateUserTimerCaches(req.userId);

    res.json({
      success: true,
      message: 'Work session deleted successfully',
      id,
    });
  } catch (error) {
    next(error);
  }
};
