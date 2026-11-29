const { Op } = require('sequelize');
const { HelpGuide } = require('../models');

const DEFAULT_HELP_GUIDES = [
  {
    id: 'help-dashboard',
    moduleName: 'Dashboard',
    slug: 'dashboard',
    category: 'Overview',
    icon: 'LayoutDashboard',
    color: '#3B82F6',
    orderIndex: 1,
    summary: 'Executive overview of today’s work timer, productivity trend, progress rings, and scheduled sequence.',
    steps: [
      { stepNumber: 1, title: 'Start or Stop Live Work Timer', buttonName: 'Start Work / Stop Work', buttonPosition: 'Top Work Tracker Bar (Right)', description: 'Click Start Work to begin tracking live deep work time across both Web and Mobile simultaneously.' },
      { stepNumber: 2, title: 'Quick Add Task', buttonName: '+ Add Task', buttonPosition: 'Top Global Header (Right)', description: 'Opens the task creation modal from any screen to schedule a new task for today or any date.' },
      { stepNumber: 3, title: 'Switch Productivity Range', buttonName: 'Week / Month / Year', buttonPosition: 'Monthly Productivity Trend Card (Top-Right)', description: 'Toggle between 7-day, 30-day, and yearly task completion trends.' },
    ],
  },
  {
    id: 'help-todays-tasks',
    moduleName: "Today's Tasks",
    slug: 'todays-tasks',
    category: 'Execution',
    icon: 'CheckSquare',
    color: '#10B981',
    orderIndex: 2,
    summary: 'Manage daily tasks, mark completions, reschedule, or move time slots.',
    steps: [
      { stepNumber: 1, title: 'Create a New Task', buttonName: '+ Add Task', buttonPosition: 'Top Header (Right) or Page Header', description: 'Fill in title, date, start/end time, priority, category, and optional goal link.' },
      { stepNumber: 2, title: 'Complete a Task', buttonName: 'Task Checkbox / Tick', buttonPosition: 'Left side of each Task Row', description: 'Click the checkbox to mark a task completed and automatically update goal progress.' },
      { stepNumber: 3, title: 'Bulk Import Tasks', buttonName: 'Import', buttonPosition: 'Top Global Header (Next to + Add Task)', description: 'Upload CSV or Excel schedules to batch-create multiple tasks at once.' },
    ],
  },
  {
    id: 'help-work-tracker',
    moduleName: 'Work Tracker',
    slug: 'work-tracker',
    category: 'Execution',
    icon: 'Timer',
    color: '#06B6D4',
    orderIndex: 3,
    summary: 'Track live deep work sessions, log manual blocks, and review daily work logs.',
    steps: [
      { stepNumber: 1, title: 'Start Focus Timer', buttonName: 'Start Work', buttonPosition: 'Top Timer Card (Right)', description: 'Select an optional task and click Start Work. Syncs in real time with Mobile.' },
      { stepNumber: 2, title: 'Stop & Log Session', buttonName: 'Stop Work', buttonPosition: 'Top Timer Card (Right, Red Button)', description: 'Choose a stop reason and optional notes to save the session to PostgreSQL.' },
      { stepNumber: 3, title: 'Log Past Work Manually', buttonName: '+ Log Past Session', buttonPosition: 'Session History Header (Top-Right)', description: 'Record offline or past focus blocks with start/end time and duration.' },
    ],
  },
  {
    id: 'help-screen-time',
    moduleName: 'Screen Time',
    slug: 'screen-time',
    category: 'Analytics',
    icon: 'Smartphone',
    color: '#EC4899',
    orderIndex: 4,
    summary: 'Log daily total mobile screen time, register app limits, and track exceeded usage.',
    steps: [
      { stepNumber: 1, title: 'Register Apps & Limits', buttonName: 'Manage Apps', buttonPosition: 'Screen Time Header (Top-Right)', description: 'Add apps (e.g., Instagram, YouTube) and set their daily limit in minutes. Use Edit/Delete icons to update.' },
      { stepNumber: 2, title: 'Log Daily Total Screen Time', buttonName: '+ Add Total Screen Time', buttonPosition: 'Screen Time Header (Top-Right, Pink Button)', description: 'Enter the date, total hours/minutes, and optional daily limit.' },
      { stepNumber: 3, title: 'Add App Breakdown', buttonName: '+ Add App Time', buttonPosition: 'Inside Each Daily Card (Top-Right)', description: 'Select a registered app and enter minutes spent. Over-limit apps highlight in red with the exact gap.' },
    ],
  },
  {
    id: 'help-analytics',
    moduleName: 'Charts & Analytics',
    slug: 'analytics',
    category: 'Analytics',
    icon: 'BarChart3',
    color: '#EC4899',
    orderIndex: 5,
    summary: 'Visual trends for Goals, Categories, Task Completion, Work Tracker Time (HH:MM:SS), and Mobile Screen Time.',
    steps: [
      { stepNumber: 1, title: 'Toggle Work Tracker Line / Bar View', buttonName: 'Line | Bar', buttonPosition: 'Work Tracker Time Card Header (Top-Right)', description: 'Switch between Line and Bar charts and hover for exact HH:MM:SS durations.' },
      { stepNumber: 2, title: 'Filter Screen Time by App or Total', buttonName: 'Total Screen Time Dropdown', buttonPosition: 'Mobile Screen Time Card Header (Top-Right)', description: 'Select Total Screen Time or any specific app to compare Entered Time vs Limit Time.' },
    ],
  },
  {
    id: 'help-knowledge',
    moduleName: 'Knowledge Base & Lessons',
    slug: 'knowledge',
    category: 'Learning',
    icon: 'BookOpen',
    color: '#F59E0B',
    orderIndex: 6,
    summary: 'Organize folders, sequential lesson chains, notes, and Excel tables.',
    steps: [
      { stepNumber: 1, title: 'Create Folder, Lesson, or Table', buttonName: 'New Folder / New Lesson / New Table', buttonPosition: 'Knowledge Base Header (Top-Right)', description: 'Add folders, rich lessons, or spreadsheet tables inside Root Base or any folder.' },
      { stepNumber: 2, title: 'Switch to Chain View', buttonName: 'Chain View', buttonPosition: 'Toolbar (Next to PC Explorer & Cards)', description: 'View and drag-reorder sequential lesson pathways. Clicking a folder opens its nested Chain View.' },
      { stepNumber: 3, title: 'Read & Navigate Pathway', buttonName: 'Start / Click Lesson Row', buttonPosition: 'Pathway Header (Right) or Step Row', description: 'Opens the 2-column Reader with the left Pathway Outline rail and Previous/Next step cards.' },
    ],
  },
  {
    id: 'help-curriculum',
    moduleName: 'Curriculum Manager',
    slug: 'curriculum',
    category: 'Learning',
    icon: 'GitBranch',
    color: '#10B981',
    orderIndex: 7,
    summary: 'Build structured Learning Plans with Sections, Topics (1), and recursive Subtopics (1.1, 1.1.1) with blue-tick completion.',
    steps: [
      { stepNumber: 1, title: 'Create a Learning Plan', buttonName: '+ New Plan', buttonPosition: 'Curriculum Manager Header (Top-Right)', description: 'Create a new plan manually or import a full hierarchy using Import Curriculum.' },
      { stepNumber: 2, title: 'Add Sections, Topics & Nested Subtopics', buttonName: '+ Section / + Topic / + Subtopic', buttonPosition: 'Plan Header & Hover Action Icons on Each Node', description: 'Add Topic 1, then click + on Topic 1 to add Subtopic 1.1, and + on 1.1 to add 1.1.1.' },
      { stepNumber: 3, title: 'Confirm Completion with Blue Tick', buttonName: 'Blue Tick Circle', buttonPosition: 'Left of Every Topic & Subtopic', description: 'Click the tick to mark complete. When all child subtopics (e.g. 1.1 & 1.2) are done, the parent (1) auto-completes!' },
    ],
  },
  {
    id: 'help-reports',
    moduleName: 'Reports & Export',
    slug: 'reports',
    category: 'Analytics',
    icon: 'FileSpreadsheet',
    color: '#06B6D4',
    orderIndex: 8,
    summary: 'Audit Pending, Completed, Missed, Rescheduled, Habits, Goals, Red Flags, Tracker Logs, Screen Time, and Daily Standup.',
    steps: [
      { stepNumber: 1, title: 'Choose a Report View', buttonName: 'Reports Submenu / Report Tabs', buttonPosition: 'Left Sidebar under Reports (or Horizontal Tabs on Mobile)', description: 'Select any of the 10 report views including Mobile Screen Time and Habits.' },
      { stepNumber: 2, title: 'Export Report', buttonName: 'Excel / Word / PDF', buttonPosition: 'Report Toolbar (Top-Right)', description: 'Download filtered report tables directly to Excel, Word, or PDF.' },
    ],
  },
  {
    id: 'help-goals-habits',
    moduleName: 'Goals & Habits',
    slug: 'goals-habits',
    category: 'Planning',
    icon: 'Target',
    color: '#8B5CF6',
    orderIndex: 9,
    summary: 'Track long-term goals, link tasks, and build daily habit streaks.',
    steps: [
      { stepNumber: 1, title: 'Create a Goal', buttonName: '+ Create Goal', buttonPosition: 'Goals Page Header (Top-Right)', description: 'Set target date, category, and milestones; progress updates as linked tasks complete.' },
      { stepNumber: 2, title: 'Check Off Daily Habits', buttonName: 'Habit Check-In Button', buttonPosition: 'Right Side of Each Habit Card', description: 'Log today’s check-in to increment your current and best streak.' },
    ],
  },
  {
    id: 'help-flags-requests',
    moduleName: 'Red Flags, Deviations & Requests',
    slug: 'flags-requests',
    category: 'Audits',
    icon: 'Flag',
    color: '#EF4444',
    orderIndex: 10,
    summary: 'Monitor overdue tasks, log schedule deviations, and reschedule missed work.',
    steps: [
      { stepNumber: 1, title: 'Resolve Overdue Tasks', buttonName: 'Complete / Reschedule / Cancel', buttonPosition: 'Action Buttons on Each Red Flag or Request Card', description: 'Clear overdue items or reschedule them to a new date with remarks.' },
      { stepNumber: 2, title: 'Log Schedule Deviation', buttonName: '+ Log Deviation', buttonPosition: 'Mistakes & Deviations Header (Top-Right)', description: 'Record interruptions or gaps with category and duration.' },
    ],
  },
];

async function ensureDefaultHelpGuides() {
  const count = await HelpGuide.count();
  if (count === 0) {
    await HelpGuide.bulkCreate(DEFAULT_HELP_GUIDES);
  }
}

exports.getAllHelpGuides = async (req, res, next) => {
  try {
    await ensureDefaultHelpGuides();
    const where = req.userId
      ? { [Op.or]: [{ userId: req.userId }, { userId: null }] }
      : {};
    const guides = await HelpGuide.findAll({
      where,
      order: [['orderIndex', 'ASC'], ['createdAt', 'ASC']],
    });
    res.json({ success: true, count: guides.length, data: guides });
  } catch (err) {
    next(err);
  }
};

exports.getHelpGuideById = async (req, res, next) => {
  try {
    const guide = await HelpGuide.findByPk(req.params.id);
    if (!guide) {
      return res.status(404).json({ success: false, message: 'Help guide not found.' });
    }
    res.json({ success: true, data: guide });
  } catch (err) {
    next(err);
  }
};

exports.createHelpGuide = async (req, res, next) => {
  try {
    const { moduleName, category, icon, color, summary, steps, orderIndex } = req.body || {};
    if (!moduleName || !String(moduleName).trim()) {
      return res.status(400).json({ success: false, message: 'moduleName is required.' });
    }
    const cleanName = String(moduleName).trim();
    const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const maxOrder = await HelpGuide.max('orderIndex');
    const guide = await HelpGuide.create({
      id: `help-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      moduleName: cleanName,
      slug: slug || `module-${Date.now()}`,
      category: category || 'General',
      icon: icon || 'HelpCircle',
      color: color || '#3B82F6',
      summary: summary || '',
      steps: Array.isArray(steps) ? steps : [],
      orderIndex: orderIndex !== undefined ? Number(orderIndex) : (maxOrder || 0) + 1,
      userId: req.userId || null,
    });
    res.status(201).json({ success: true, data: guide });
  } catch (err) {
    next(err);
  }
};

exports.updateHelpGuide = async (req, res, next) => {
  try {
    const guide = await HelpGuide.findByPk(req.params.id);
    if (!guide) {
      return res.status(404).json({ success: false, message: 'Help guide not found.' });
    }
    const { moduleName, category, icon, color, summary, steps, orderIndex } = req.body || {};
    const cleanName = moduleName !== undefined ? String(moduleName).trim() : guide.moduleName;
    if (!cleanName) {
      return res.status(400).json({ success: false, message: 'moduleName cannot be empty.' });
    }
    await guide.update({
      moduleName: cleanName,
      category: category !== undefined ? category : guide.category,
      icon: icon !== undefined ? icon : guide.icon,
      color: color !== undefined ? color : guide.color,
      summary: summary !== undefined ? summary : guide.summary,
      steps: Array.isArray(steps) ? steps : guide.steps,
      orderIndex: orderIndex !== undefined ? Number(orderIndex) : guide.orderIndex,
    });
    res.json({ success: true, data: guide });
  } catch (err) {
    next(err);
  }
};

exports.deleteHelpGuide = async (req, res, next) => {
  try {
    const guide = await HelpGuide.findByPk(req.params.id);
    if (!guide) {
      return res.status(404).json({ success: false, message: 'Help guide not found.' });
    }
    await guide.destroy();
    res.json({ success: true, message: 'Help guide deleted.' });
  } catch (err) {
    next(err);
  }
};

