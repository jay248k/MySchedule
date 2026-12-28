const { DailyReport, Task, Category, Goal } = require('../models');
const { Op } = require('sequelize');
const ExcelJS = require('exceljs');
const cacheManager = require('../utils/cacheManager');

exports.getAllReports = async (req, res, next) => {
  try {
    const cacheKey = `reports_${req.userId || 'public'}`;
    const cached = cacheManager.get(cacheKey);
    if (cached) {
      return res.json({ success: true, count: cached.length, data: cached, fromCache: true });
    }

    const where = {};
    if (req.userId) {
      where.userId = req.userId;
    }

    const limit = req.query.limit || req.query.take ? parseInt(req.query.limit || req.query.take, 10) : undefined;
    const offset = req.query.offset || req.query.skip ? parseInt(req.query.offset || req.query.skip, 10) : undefined;

    const findOptions = {
      where,
      order: [['date', 'DESC']],
      ...(limit !== undefined && !isNaN(limit) && { limit }),
      ...(offset !== undefined && !isNaN(offset) && { offset }),
    };

    // Use findAndCountAll for single query with pagination count
    const { count: total, rows: reports } = await DailyReport.findAndCountAll(findOptions);

    if (!limit && !offset) {
      cacheManager.set(cacheKey, reports, 60);
    }
    res.json({ success: true, count: reports.length, total, data: reports });
  } catch (error) {
    next(error);
  }
};

exports.getReportByDate = async (req, res, next) => {
  try {
    const { date } = req.params;
    const where = { date };
    if (req.userId) {
      where.userId = req.userId;
    }

    const report = await DailyReport.findOne({ where });
    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found for this date' });
    }
    res.json({ success: true, data: report });
  } catch (error) {
    next(error);
  }
};

exports.saveReport = async (req, res, next) => {
  try {
    const {
      date,
      title,
      accomplishments,
      highlights,
      blockers,
      tomorrowPlan,
      hoursLogged,
      rating,
      mood,
      tasksCompletedCount,
      tasksTotalCount,
    } = req.body;

    if (!date) {
      return res.status(400).json({ success: false, message: 'Report date is required' });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ success: false, message: 'Report date must be in YYYY-MM-DD format' });
    }
    if (hoursLogged !== undefined) {
      const h = Number(hoursLogged);
      if (isNaN(h) || h < 0 || h > 24) {
        return res.status(400).json({ success: false, message: 'Hours logged must be between 0 and 24 hours' });
      }
    }
    if (rating !== undefined) {
      const r = Number(rating);
      if (isNaN(r) || r < 1 || r > 5) {
        return res.status(400).json({ success: false, message: 'Rating must be a score between 1 and 5' });
      }
    }

    const reportTitle = title || `Daily Work Report - ${date}`;
    const userId = req.userId || req.body.userId || null;
    const reportId = userId ? `report-${userId}-${date}` : `report-${date}`;

    const [report] = await DailyReport.upsert({
      id: reportId,
      date,
      title: reportTitle,
      accomplishments: accomplishments || null,
      highlights: highlights || null,
      blockers: blockers || null,
      tomorrowPlan: tomorrowPlan || null,
      hoursLogged: hoursLogged !== undefined ? Number(hoursLogged) : 0,
      rating: rating !== undefined ? Number(rating) : 5,
      mood: mood || 'productive',
      tasksCompletedCount: tasksCompletedCount || 0,
      tasksTotalCount: tasksTotalCount || 0,
      userId,
      submittedAt: new Date(),
    });

    cacheManager.invalidateReports(userId);
    res.json({ success: true, data: report });
  } catch (error) {
    next(error);
  }
};

exports.deleteReport = async (req, res, next) => {
  try {
    const { date } = req.params;
    const where = { date };
    if (req.userId) where.userId = req.userId;

    const report = await DailyReport.findOne({ where });
    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found' });
    }
    await report.destroy();
    cacheManager.invalidateReports(req.userId);
    res.json({ success: true, message: 'Report deleted successfully' });
  } catch (error) {
    next(error);
  }
};

exports.exportReportsExcel = async (req, res, next) => {
  try {
    const { fromDate, toDate } = req.query;
    const where = {};
    if (req.userId) where.userId = req.userId;
    if (fromDate && toDate) {
      where.date = { [Op.between]: [fromDate, toDate] };
    } else if (fromDate) {
      where.date = { [Op.gte]: fromDate };
    } else if (toDate) {
      where.date = { [Op.lte]: toDate };
    }

    const tasks = await Task.findAll({
      where,
      include: [
        { model: Category, as: 'Category', attributes: ['name'] },
        { model: Goal, as: 'Goal', attributes: ['title'] },
      ],
      order: [['date', 'ASC'], ['startTime', 'ASC']],
    });

    const headers = ['Task Title', 'Category', 'Goal', 'Scheduled Date', 'Time Slot', 'Priority', 'Status'];
    const rows = tasks.map((t) => [
      t.title || '',
      t.Category?.name || 'General',
      t.Goal?.title || '-',
      t.date || '',
      t.startTime ? `${t.startTime}${t.endTime ? ` - ${t.endTime}` : ''}` : '-',
      (t.priority || 'Medium').toUpperCase(),
      (t.status || 'pending').toUpperCase(),
    ]);

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Work Report', {
      views: [{ state: 'frozen', xSplit: 0, ySplit: 1 }],
    });

    const headerRow = worksheet.addRow(headers);
    headerRow.height = 26;
    headerRow.eachCell((cell) => {
      cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D4ED8' } };
      cell.alignment = { vertical: 'middle', horizontal: 'left' };
      cell.border = { bottom: { style: 'medium', color: { argb: 'FF1E3A8A' } } };
    });

    rows.forEach((rowArr, idx) => {
      const dataRow = worksheet.addRow(rowArr);
      dataRow.height = 20;
      const isEven = idx % 2 === 1;
      dataRow.eachCell({ includeEmpty: true }, (cell) => {
        cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } };
        if (isEven) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
        }
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
        cell.border = { bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } } };
      });
    });

    worksheet.columns = headers.map((h, colIdx) => {
      let maxLen = String(h).length;
      rows.forEach((r) => {
        const val = r[colIdx] ? String(r[colIdx]) : '';
        if (val.length > maxLen) maxLen = val.length;
      });
      return { width: Math.min(Math.max(maxLen + 5, 14), 45) };
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const label = fromDate && toDate ? `${fromDate}_to_${toDate}` : 'All';
    const filename = `MySchedule_Report_${label}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(Buffer.from(buffer));
  } catch (error) {
    next(error);
  }
};
