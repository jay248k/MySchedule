const { Thought } = require('../models');
const { Op } = require('sequelize');
const cacheManager = require('../utils/cacheManager');

exports.getThoughts = async (req, res, next) => {
  try {
    const cacheKey = `thoughts_${req.userId || 'public'}_${JSON.stringify(req.query)}`;
    const cached = cacheManager.get(cacheKey);
    if (cached) {
      return res.json({ ...cached, fromCache: true });
    }

    const where = { userId: req.userId };
    const { category, search, page = 1, limit = 50 } = req.query;
    if (category && category !== 'All') {
      where.category = category;
    }
    if (search && search.trim()) {
      where[Op.or] = [
        { text: { [Op.like]: `%${search.trim()}%` } },
        { category: { [Op.like]: `%${search.trim()}%` } },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
    const offset = (pageNum - 1) * limitNum;

    const { count: total, rows: thoughts } = await Thought.findAndCountAll({
      where,
      order: [
        ['isPinned', 'DESC'],
        ['createdAt', 'DESC'],
      ],
      limit: limitNum,
      offset,
    });

    const payload = {
      success: true,
      count: thoughts.length,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
      data: thoughts,
    };
    cacheManager.set(cacheKey, payload, 300);
    res.json(payload);
  } catch (error) {
    next(error);
  }
};

exports.getThoughtById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const thought = await Thought.findByPk(id);
    if (!thought) {
      return res.status(404).json({ success: false, message: 'Thought not found' });
    }
    res.json({ success: true, data: thought });
  } catch (error) {
    next(error);
  }
};

exports.createThought = async (req, res, next) => {
  try {
    const { text, category, bookName, author, isFavorite, isPinned } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ success: false, message: 'Thought text is required' });
    }

    const newThought = await Thought.create({
      id: `thought-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      text: text.trim(),
      category: category || 'Motivation',
      bookName: bookName && String(bookName).trim() ? String(bookName).trim() : null,
      author: author && String(author).trim() ? String(author).trim() : null,
      isFavorite: Boolean(isFavorite),
      isPinned: Boolean(isPinned),
      userId: req.userId || null,
    });

    res.status(201).json({
      success: true,
      message: 'Thought saved successfully',
      data: newThought,
    });
  } catch (error) {
    next(error);
  }
};

exports.updateThought = async (req, res, next) => {
  try {
    const { id } = req.params;
    const thought = await Thought.findByPk(id);
    if (!thought) {
      return res.status(404).json({ success: false, message: 'Thought not found' });
    }

    const { text, category, bookName, author, isFavorite, isPinned } = req.body;
    await thought.update({
      ...(text !== undefined && { text: text.trim() }),
      ...(category !== undefined && { category }),
      ...(bookName !== undefined && { bookName: bookName && String(bookName).trim() ? String(bookName).trim() : null }),
      ...(author !== undefined && { author: author && String(author).trim() ? String(author).trim() : null }),
      ...(isFavorite !== undefined && { isFavorite: Boolean(isFavorite) }),
      ...(isPinned !== undefined && { isPinned: Boolean(isPinned) }),
    });

    res.json({
      success: true,
      message: 'Thought updated successfully',
      data: thought,
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteThought = async (req, res, next) => {
  try {
    const { id } = req.params;
    const thought = await Thought.findByPk(id);
    if (!thought) {
      return res.status(404).json({ success: false, message: 'Thought not found' });
    }

    await thought.destroy();
    res.json({
      success: true,
      message: 'Thought deleted successfully',
      id,
    });
  } catch (error) {
    next(error);
  }
};

