const { WorkRequest, Task, Category } = require('../models');
const { Op } = require('sequelize');
const cacheManager = require('../utils/cacheManager');

exports.getAllRequests = async (req, res, next) => {
  try {
    const cacheKey = `work_requests_${req.userId || 'public'}_${JSON.stringify(req.query)}`;
    const cached = cacheManager.get(cacheKey);
    if (cached) {
      return res.json({ ...cached, fromCache: true });
    }

    const where = {};
    const { status, date } = req.query;

    if (status) {
      where.status = status;
    }
    if (date) {
      where.date = date;
    }
    if (req.userId) {
      where.userId = req.userId;
    }

    const requests = await WorkRequest.findAll({
      where,
      order: [['createdAt', 'DESC']],
      include: Task ? [{
        model: Task,
        as: 'task',
        attributes: ['id', 'title', 'categoryId', 'priority', 'status'],
        include: Category ? [{ model: Category, as: 'category', attributes: ['id', 'name', 'color'] }] : [],
      }] : [],
    });

    const payload = {
      success: true,
      count: requests.length,
      data: requests,
    };
    cacheManager.set(cacheKey, payload, 300);
    res.json(payload);
  } catch (error) {
    next(error);
  }
};

exports.getRequestById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const request = await WorkRequest.findByPk(id, {
      include: Task ? [{
        model: Task,
        as: 'task',
        attributes: ['id', 'title', 'categoryId', 'priority', 'status'],
        include: Category ? [{ model: Category, as: 'category', attributes: ['id', 'name', 'color'] }] : [],
      }] : [],
    });

    if (!request) {
      return res.status(404).json({ success: false, message: 'Work request not found' });
    }

    res.json({ success: true, data: request });
  } catch (error) {
    next(error);
  }
};

exports.createRequest = async (req, res, next) => {
  try {
    const {
      id,
      title,
      date,
      startTime,
      endTime,
      reason,
      status,
      actionRemarks,
      rescheduledDate,
      rescheduledStartTime,
      rescheduledEndTime,
      taskId,
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Request title is required' });
    }
    if (!date) {
      return res.status(400).json({ success: false, message: 'Request date is required' });
    }
    if (!reason || !reason.trim()) {
      return res.status(400).json({ success: false, message: 'Please provide a reason for the request' });
    }
    if (startTime && endTime && endTime <= startTime) {
      return res.status(400).json({ success: false, message: 'End time must be after start time' });
    }

    const requestId = id || `req-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const userId = req.userId || req.body.userId || null;
    let resolvedTaskId = null;
    if (taskId && String(taskId).trim() !== '' && taskId !== 'none') {
      resolvedTaskId = String(taskId).trim();
    }

    const newRequest = await WorkRequest.create({
      id: requestId,
      title,
      date,
      startTime: startTime || null,
      endTime: endTime || null,
      reason,
      status: status || 'pending',
      actionRemarks: actionRemarks || null,
      rescheduledDate: rescheduledDate || null,
      rescheduledStartTime: rescheduledStartTime || null,
      rescheduledEndTime: rescheduledEndTime || null,
      taskId: resolvedTaskId,
      userId,
    });

    if (status === 'rescheduled' && resolvedTaskId && Task) {
      await Task.update(
        {
          date: rescheduledDate || date,
          ...(rescheduledStartTime && { startTime: rescheduledStartTime }),
          ...(rescheduledEndTime && { endTime: rescheduledEndTime }),
          status: 'pending',
        },
        { where: { id: resolvedTaskId } }
      ).catch(() => {});
    }

    res.status(201).json({
      success: true,
      message: 'Work request submitted successfully',
      data: newRequest,
    });
  } catch (error) {
    next(error);
  }
};

exports.completeRequest = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { actionRemarks } = req.body;

    const request = await WorkRequest.findByPk(id);
    if (!request) {
      return res.status(404).json({ success: false, message: 'Work request not found' });
    }

    await request.update({
      status: 'completed',
      actionRemarks: actionRemarks || 'Marked completed by user',
    });

    // If linked to a task, mark task as completed
    if (request.taskId && Task) {
      await Task.update({ status: 'completed' }, { where: { id: request.taskId } }).catch(() => {});
    }

    res.json({
      success: true,
      message: 'Request marked as completed',
      data: request,
    });
  } catch (error) {
    next(error);
  }
};

exports.rescheduleRequest = async (req, res, next) => {
  try {
    const { id } = req.params;
    const targetDate = req.body.rescheduledDate || req.body.date;
    const targetStartTime = req.body.rescheduledStartTime || req.body.startTime;
    const targetEndTime = req.body.rescheduledEndTime || req.body.endTime;
    const targetRemarks = req.body.actionRemarks || req.body.remarks || `Rescheduled to ${targetDate}`;

    if (!targetDate) {
      return res.status(400).json({ success: false, message: 'Rescheduled date is required' });
    }

    const request = await WorkRequest.findByPk(id);
    if (!request) {
      return res.status(404).json({ success: false, message: 'Work request not found' });
    }

    await request.update({
      status: 'rescheduled',
      rescheduledDate: targetDate,
      rescheduledStartTime: targetStartTime || null,
      rescheduledEndTime: targetEndTime || null,
      actionRemarks: targetRemarks,
    });

    // If linked to a task, update task's date and timeslot
    if (request.taskId && Task) {
      await Task.update(
        {
          date: targetDate,
          ...(targetStartTime && { startTime: targetStartTime }),
          ...(targetEndTime && { endTime: targetEndTime }),
          status: 'pending',
        },
        { where: { id: request.taskId } }
      ).catch(() => {});
    }

    res.json({
      success: true,
      message: 'Request rescheduled successfully',
      data: request,
    });
  } catch (error) {
    next(error);
  }
};

exports.cancelRequest = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { actionRemarks } = req.body;

    if (!actionRemarks || !actionRemarks.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Cancellation remarks are mandatory when canceling a request',
      });
    }

    const request = await WorkRequest.findByPk(id);
    if (!request) {
      return res.status(404).json({ success: false, message: 'Work request not found' });
    }

    await request.update({
      status: 'cancelled',
      actionRemarks: actionRemarks.trim(),
    });

    // If linked to a task, update task status or description
    if (request.taskId && Task) {
      await Task.update(
        { status: 'cancelled' },
        { where: { id: request.taskId } }
      ).catch(() => {});
    }

    res.json({
      success: true,
      message: 'Request cancelled with remarks recorded',
      data: request,
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteRequest = async (req, res, next) => {
  try {
    const { id } = req.params;
    const request = await WorkRequest.findByPk(id);

    if (!request) {
      return res.status(404).json({ success: false, message: 'Work request not found' });
    }

    await request.destroy();

    res.json({
      success: true,
      message: 'Work request deleted successfully',
      id,
    });
  } catch (error) {
    next(error);
  }
};
