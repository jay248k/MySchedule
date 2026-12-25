const { Task, Category, Goal, WorkRequest, Reschedule, TaskRescheduleMapping } = require('../models');
const { Op } = require('sequelize');
const cacheManager = require('../utils/cacheManager');

const RESCHEDULE_INCLUDES = [
  {
    model: TaskRescheduleMapping,
    as: 'rescheduledToMappings',
    include: [{ model: Reschedule, as: 'reschedule' }],
  },
  {
    model: TaskRescheduleMapping,
    as: 'rescheduledFromMappings',
    include: [{ model: Reschedule, as: 'reschedule' }],
  },
];

exports.getAllTasks = async (req, res, next) => {
  try {
    const cacheKey = `tasks_${req.userId || 'public'}_${JSON.stringify(req.query)}`;
    const cached = cacheManager.get(cacheKey);
    if (cached) {
      return res.json({ ...cached, fromCache: true });
    }

    const { date, startDate, endDate, categoryId, goalId, status, priority } = req.query;
    const where = {};

    if (date) {
      where.date = date;
    } else if (startDate && endDate) {
      where.date = { [Op.between]: [startDate, endDate] };
    }

    if (categoryId && categoryId !== 'all') {
      where.categoryId = categoryId;
    }

    if (goalId && goalId !== 'all') {
      where.goalId = goalId;
    }

    if (status && status !== 'all') {
      where.status = status;
    }

    if (priority && priority !== 'all') {
      where.priority = priority;
    }

    if (req.userId) {
      where.userId = req.userId;
    }

    const limit = req.query.limit || req.query.take ? parseInt(req.query.limit || req.query.take, 10) : undefined;
    const offset = req.query.offset || req.query.skip ? parseInt(req.query.offset || req.query.skip, 10) : undefined;
    const hasPagination = (limit !== undefined && !isNaN(limit)) || (offset !== undefined && !isNaN(offset));

    const findOptions = {
      where,
      include: [
        { model: Category, as: 'category', attributes: ['id', 'name', 'color', 'icon'] },
        { model: Goal, as: 'goal', attributes: ['id', 'title', 'category'] },
        ...RESCHEDULE_INCLUDES,
      ],
      order: [
        ['date', 'ASC'],
        ['startTime', 'ASC'],
      ],
      ...(limit !== undefined && !isNaN(limit) && { limit }),
      ...(offset !== undefined && !isNaN(offset) && { offset }),
    };

    let total;
    let tasks;
    if (hasPagination) {
      const result = await Task.findAndCountAll({ ...findOptions, distinct: true });
      total = result.count;
      tasks = result.rows;
    } else {
      tasks = await Task.findAll(findOptions);
      total = tasks.length;
    }

    const payload = { success: true, count: tasks.length, total, data: tasks };
    cacheManager.set(cacheKey, payload, 300);
    res.json(payload);
  } catch (error) {
    next(error);
  }
};

exports.getTaskById = async (req, res, next) => {
  try {
    const task = await Task.findByPk(req.params.id, {
      include: [
        { model: Category, as: 'category' },
        { model: Goal, as: 'goal' },
        ...RESCHEDULE_INCLUDES,
      ],
    });
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }
    res.json({ success: true, data: task });
  } catch (error) {
    next(error);
  }
};

const normalizePriority = (p) => {
  if (!p) return 'Medium';
  const lower = String(p).toLowerCase();
  if (lower === 'high') return 'High';
  if (lower === 'low') return 'Low';
  return 'Medium';
};

const timeToMinutes = (tStr) => {
  if (!tStr) return 0;
  const parts = String(tStr).split(':');
  const h = parseInt(parts[0], 10) || 0;
  const m = parseInt(parts[1], 10) || 0;
  return h * 60 + m;
};

const checkTaskConflict = async ({ date, startTime, endTime, excludeTaskId, userId }) => {
  if (!date || !startTime || !endTime) return null;
  const s = timeToMinutes(startTime);
  const e = timeToMinutes(endTime);
  if (e <= s) return null;

  const where = {
    date,
    startTime: { [Op.ne]: null },
    endTime: { [Op.ne]: null },
  };
  if (excludeTaskId) {
    where.id = { [Op.ne]: excludeTaskId };
  }
  if (userId) {
    where.userId = userId;
  }

  const existingTasks = await Task.findAll({
    where,
    attributes: ['id', 'title', 'startTime', 'endTime'],
  });
  for (const existing of existingTasks) {
    const exS = timeToMinutes(existing.startTime);
    const exE = timeToMinutes(existing.endTime);
    if (exE > exS) {
      if (s < exE && e > exS) {
        return existing;
      }
    }
  }
  return null;
};

exports.createTask = async (req, res, next) => {
  try {
    const { id, title, description, date, startTime, endTime, categoryId, category, priority, goalId, status, color } =
      req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Task title is required' });
    }
    if (title.trim().length > 255) {
      return res.status(400).json({ success: false, message: 'Task title cannot exceed 255 characters' });
    }
    if (!date) {
      return res.status(400).json({ success: false, message: 'Task date is required' });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ success: false, message: 'Task date must be in YYYY-MM-DD format' });
    }

    if (startTime && endTime) {
      if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
        return res.status(400).json({ success: false, message: 'End time must be after start time' });
      }

      const conflict = await checkTaskConflict({
        date,
        startTime,
        endTime,
        excludeTaskId: id || null,
        userId: req.userId || req.body.userId || null,
      });

      if (conflict) {
        return res.status(409).json({
          success: false,
          message: `Time slot conflict: "${conflict.title}" is already scheduled between ${conflict.startTime} and ${conflict.endTime}. Other tasks cannot be scheduled in this slot.`,
          conflict: {
            id: conflict.id,
            title: conflict.title,
            startTime: conflict.startTime,
            endTime: conflict.endTime,
          },
        });
      }
    }

    let resolvedCategoryId = null;
    if (categoryId && String(categoryId).trim() !== '' && categoryId !== 'none' && categoryId !== 'all') {
      resolvedCategoryId = String(categoryId).trim();
    } else if (category) {
      const catName = typeof category === 'string' ? category.trim() : category.name?.trim();
      if (catName) {
        const foundCat = await Category.findOne({
          where: { name: catName },
        });
        if (foundCat) resolvedCategoryId = foundCat.id;
      }
    }

    let resolvedGoalId = null;
    if (goalId && String(goalId).trim() !== '' && goalId !== 'none' && goalId !== 'all') {
      resolvedGoalId = String(goalId).trim();
    }

    const task = await Task.create({
      id: id || undefined,
      title: title.trim(),
      description: description ? description.trim() : null,
      date,
      startTime: startTime || null,
      endTime: endTime || null,
      categoryId: resolvedCategoryId,
      color: color || null,
      priority: normalizePriority(priority),
      goalId: resolvedGoalId,
      status: status || 'pending',
      userId: req.userId || req.body.userId || null,
    });

    // Reload with associations
    const createdTask = await Task.findByPk(task.id, {
      include: [
        { model: Category, as: 'category' },
        { model: Goal, as: 'goal' },
      ],
    });

    res.status(201).json({ success: true, data: createdTask });
  } catch (error) {
    next(error);
  }
};

exports.bulkCreateTasks = async (req, res, next) => {
  try {
    const rawTasks = Array.isArray(req.body) ? req.body : req.body.tasks || [];

    if (!Array.isArray(rawTasks) || rawTasks.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No tasks provided for bulk import',
      });
    }

    // Pre-fetch categories and goals for fast mapping by name
    const categories = await Category.findAll({
      attributes: ['id', 'name'],
    });
    const categoryMap = new Map();
    categories.forEach((cat) => {
      categoryMap.set(cat.name.toLowerCase().trim(), cat.id);
      categoryMap.set(cat.id, cat.id);
    });

    const goals = await Goal.findAll({
      attributes: ['id', 'title'],
    });
    const goalMap = new Map();
    goals.forEach((g) => {
      goalMap.set(g.title.toLowerCase().trim(), g.id);
      goalMap.set(g.id, g.id);
    });

    const today = new Date().toISOString().split('T')[0];
    const validTasks = [];

    for (const item of rawTasks) {
      if (!item || !item.title || !item.title.trim()) continue;

      let resolvedCategoryId = item.categoryId || null;
      if (!resolvedCategoryId && item.category) {
        const catKey = typeof item.category === 'string'
          ? item.category.toLowerCase().trim()
          : item.category?.name?.toLowerCase()?.trim();
        if (catKey && categoryMap.has(catKey)) {
          resolvedCategoryId = categoryMap.get(catKey);
        }
      }

      let resolvedGoalId = item.goalId || null;
      if (!resolvedGoalId && item.goal) {
        const goalKey = typeof item.goal === 'string'
          ? item.goal.toLowerCase().trim()
          : item.goal?.title?.toLowerCase()?.trim();
        if (goalKey && goalMap.has(goalKey)) {
          resolvedGoalId = goalMap.get(goalKey);
        }
      }

      let status = item.status ? String(item.status).toLowerCase().trim() : 'pending';
      if (!['pending', 'in-progress', 'completed', 'overdue'].includes(status)) {
        status = 'pending';
      }

      const date = item.date || today;
      const startTime = item.startTime || null;
      const endTime = item.endTime || null;

      // Check time conflict within the bulk import batch itself
      if (startTime && endTime) {
        const s = timeToMinutes(startTime);
        const e = timeToMinutes(endTime);
        if (e > s) {
          const conflict = validTasks.find((existing) => {
            if (existing.date !== date) return false;
            if (!existing.startTime || !existing.endTime) return false;
            const exS = timeToMinutes(existing.startTime);
            const exE = timeToMinutes(existing.endTime);
            if (exE > exS) {
              return s < exE && e > exS;
            }
            return false;
          });

          if (conflict) {
            // Skip this task or add it with a warning - here we skip and continue
            console.warn(`[BulkImport] Skipping task "${item.title}" due to time conflict with "${conflict.title}"`);
            continue;
          }
        }
      }

      validTasks.push({
        id: item.id || undefined,
        title: item.title.trim(),
        description: item.description ? item.description.trim() : null,
        date,
        startTime,
        endTime,
        categoryId: resolvedCategoryId,
        priority: normalizePriority(item.priority),
        goalId: resolvedGoalId,
        status: status,
        userId: req.userId || item.userId || null,
      });
    }

    if (validTasks.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid task records found (title is required for each task)',
      });
    }

    const created = await Task.bulkCreate(validTasks, { returning: true });

    // Fetch created tasks with associations included
    const createdIds = created.map((t) => t.id);
    const populated = await Task.findAll({
      where: { id: createdIds },
      include: [
        { model: Category, as: 'category' },
        { model: Goal, as: 'goal' },
      ],
      order: [
        ['date', 'ASC'],
        ['startTime', 'ASC'],
      ],
    });

    res.status(201).json({
      success: true,
      count: populated.length,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

exports.updateTask = async (req, res, next) => {
  try {
    const where = { id: req.params.id };
    if (req.userId) {
      where.userId = req.userId;
    }
    const task = await Task.findOne({ where });
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    const { title, description, date, startTime, endTime, categoryId, category, priority, goalId, status, color } =
      req.body;

    if (title !== undefined) {
      if (!title || !title.trim()) {
        return res.status(400).json({ success: false, message: 'Task title cannot be empty' });
      }
      if (title.trim().length > 255) {
        return res.status(400).json({ success: false, message: 'Task title cannot exceed 255 characters' });
      }
    }
    if (date !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ success: false, message: 'Task date must be in YYYY-MM-DD format' });
    }

    let resolvedCategoryId = task.categoryId;
    if (categoryId !== undefined) {
      resolvedCategoryId =
        categoryId && String(categoryId).trim() !== '' && categoryId !== 'none' && categoryId !== 'all'
          ? String(categoryId).trim()
          : null;
    } else if (category) {
      const catName = typeof category === 'string' ? category.trim() : category.name?.trim();
      if (catName) {
        const foundCat = await Category.findOne({
          where: { name: catName },
        });
        if (foundCat) resolvedCategoryId = foundCat.id;
      }
    }

    let resolvedGoalId = task.goalId;
    if (goalId !== undefined) {
      resolvedGoalId =
        goalId && String(goalId).trim() !== '' && goalId !== 'none' && goalId !== 'all'
          ? String(goalId).trim()
          : null;
    }

    const targetDate = date !== undefined ? date : task.date;
    const targetStartTime = startTime !== undefined ? startTime : task.startTime;
    const targetEndTime = endTime !== undefined ? endTime : task.endTime;

    const isTimeRescheduled =
      (date !== undefined && date !== task.date) ||
      (startTime !== undefined && startTime !== task.startTime) ||
      (endTime !== undefined && endTime !== task.endTime);

    if (isTimeRescheduled && targetStartTime && targetEndTime) {
      if (timeToMinutes(targetEndTime) <= timeToMinutes(targetStartTime)) {
        return res.status(400).json({ success: false, message: 'End time must be after start time' });
      }

      const conflict = await checkTaskConflict({
        date: targetDate,
        startTime: targetStartTime,
        endTime: targetEndTime,
        excludeTaskId: task.id,
        userId: req.userId || task.userId || null,
      });

      if (conflict) {
        return res.status(409).json({
          success: false,
          message: `Time slot conflict: Cannot schedule between ${targetStartTime} and ${targetEndTime}. "${conflict.title}" is already scheduled from ${conflict.startTime} to ${conflict.endTime}.`,
          conflict: {
            id: conflict.id,
            title: conflict.title,
            startTime: conflict.startTime,
            endTime: conflict.endTime,
          },
        });
      }
    }

    await task.update({
      title: title !== undefined ? title.trim() : task.title,
      description: description !== undefined ? (description ? description.trim() : null) : task.description,
      date: date !== undefined ? date : task.date,
      startTime: startTime !== undefined ? startTime : task.startTime,
      endTime: endTime !== undefined ? endTime : task.endTime,
      categoryId: resolvedCategoryId,
      color: color !== undefined ? color : task.color,
      priority: priority !== undefined ? normalizePriority(priority) : task.priority,
      goalId: resolvedGoalId,
      status: status !== undefined ? (status === 'rescheduled' ? 'pending' : status) : task.status,
      ...(task.userId === null && req.userId ? { userId: req.userId } : {}),
    });

    const updatedTask = await Task.findByPk(task.id, {
      include: [
        { model: Category, as: 'category' },
        { model: Goal, as: 'goal' },
      ],
    });

    res.json({ success: true, data: updatedTask });
  } catch (error) {
    next(error);
  }
};

exports.toggleTaskComplete = async (req, res, next) => {
  try {
    const where = { id: req.params.id };
    if (req.userId) {
      where.userId = req.userId;
    }
    const task = await Task.findOne({ where });
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    const newStatus = task.status === 'completed' ? 'pending' : 'completed';
    await task.update({
      status: newStatus,
      ...(task.userId === null && req.userId ? { userId: req.userId } : {}),
    });

    const updatedTask = await Task.findByPk(task.id, {
      include: [
        { model: Category, as: 'category' },
        { model: Goal, as: 'goal' },
      ],
    });

    res.json({ success: true, data: updatedTask });
  } catch (error) {
    next(error);
  }
};

exports.rescheduleTask = async (req, res, next) => {
  try {
    const where = { id: req.params.id };
    if (req.userId) {
      where.userId = req.userId;
    }

    const task = await Task.findOne({ where });
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    const { date, startTime, endTime, reason } = req.body;
    const trimmedReason = String(reason || '').trim();
    if (!date) {
      return res.status(400).json({ success: false, message: 'Reschedule date is required' });
    }
    if (!startTime || !endTime) {
      return res.status(400).json({ success: false, message: 'Start time and end time are required' });
    }
    if (!trimmedReason) {
      return res.status(400).json({ success: false, message: 'Reason is required for rescheduling' });
    }
    if (endTime <= startTime) {
      return res.status(400).json({ success: false, message: 'End time must be after start time' });
    }

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    if (date < todayStr) {
      return res.status(400).json({ success: false, message: 'Cannot reschedule to a past date' });
    }
    if (date === todayStr && startTime < currentHHMM) {
      return res.status(400).json({ success: false, message: 'Cannot reschedule to a past time' });
    }

    const prevDate = task.date;
    const prevStartTime = task.startTime || null;
    const prevEndTime = task.endTime || null;

    const newTask = await Task.create({
      title: task.title,
      description: task.description,
      date,
      startTime,
      endTime,
      categoryId: task.categoryId,
      color: task.color,
      priority: task.priority,
      goalId: task.goalId,
      status: 'pending',
      userId: req.userId || task.userId,
    });

    const rescheduleRecord = await Reschedule.create({
      previousDate: prevDate,
      previousStartTime: prevStartTime,
      previousEndTime: prevEndTime,
      newDate: date,
      newStartTime: startTime,
      newEndTime: endTime,
      reason: trimmedReason,
      userId: req.userId || task.userId,
    });

    const mappingRecord = await TaskRescheduleMapping.create({
      rescheduleId: rescheduleRecord.id,
      previousTaskId: task.id,
      newTaskId: newTask.id,
      userId: req.userId || task.userId,
    });

    const prevTimeLabel = prevStartTime ? `${prevStartTime}${prevEndTime ? ` - ${prevEndTime}` : ''}` : 'All Day';
    const nextTimeLabel = `${startTime} - ${endTime}`;

    let workRequest = null;
    if (WorkRequest) {
      workRequest = await WorkRequest.create({
        title: task.title,
        date: prevDate,
        startTime: prevStartTime,
        endTime: prevEndTime,
        reason: trimmedReason,
        status: 'rescheduled',
        actionRemarks: `Rescheduled from ${prevDate} (${prevTimeLabel}) to ${date} (${nextTimeLabel})`,
        rescheduledDate: date,
        rescheduledStartTime: startTime,
        rescheduledEndTime: endTime,
        taskId: newTask.id,
        userId: req.userId || task.userId,
      });
    }

    const [previousTaskPopulated, newTaskPopulated] = await Promise.all([
      Task.findByPk(task.id, {
        include: [
          { model: Category, as: 'category' },
          { model: Goal, as: 'goal' },
          ...RESCHEDULE_INCLUDES,
        ],
      }),
      Task.findByPk(newTask.id, {
        include: [
          { model: Category, as: 'category' },
          { model: Goal, as: 'goal' },
          ...RESCHEDULE_INCLUDES,
        ],
      }),
    ]);

    cacheManager.delPattern('tasks_');
    cacheManager.delPattern('dashboard_');
    cacheManager.delPattern('charts_');
    cacheManager.delPattern('reports_');

    res.json({
      success: true,
      message: 'Task rescheduled successfully',
      data: {
        previousTask: previousTaskPopulated,
        newTask: newTaskPopulated,
        reschedule: rescheduleRecord,
        mapping: mappingRecord,
        workRequest,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteTask = async (req, res, next) => {
  try {
    const where = { id: req.params.id };
    if (req.userId) {
      where.userId = req.userId;
    }
    const task = await Task.findOne({ where });
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    await task.destroy();
    res.json({ success: true, message: 'Task deleted successfully' });
  } catch (error) {
    next(error);
  }
};
