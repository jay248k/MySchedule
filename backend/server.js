const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');

const { sequelize } = require('./config/database');
const { optimizeDatabase } = require('./config/optimizeDatabase');
const db = require('./models');
const cacheManager = require('./utils/cacheManager');

// Import routes
const healthRoutes = require('./routes/healthRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const taskRoutes = require('./routes/taskRoutes');
const eventRoutes = require('./routes/eventRoutes');
const goalRoutes = require('./routes/goalRoutes');
const reportRoutes = require('./routes/reportRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const settingRoutes = require('./routes/settingRoutes');
const userRoutes = require('./routes/userRoutes');
const authRoutes = require('./routes/authRoutes');
const workSessionRoutes = require('./routes/workSessionRoutes');
const scheduleDeviationRoutes = require('./routes/scheduleDeviationRoutes');
const workRequestRoutes = require('./routes/workRequestRoutes');
const thoughtRoutes = require('./routes/thoughtRoutes');
const knowledgeRoutes = require('./routes/knowledgeRoutes');
const habitRoutes = require('./routes/habitRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const searchRoutes = require('./routes/searchRoutes');
const planRoutes = require('./routes/planRoutes');
const sectionRoutes = require('./routes/sectionRoutes');
const topicRoutes = require('./routes/topicRoutes');
const curriculumImportRoutes = require('./routes/curriculumImportRoutes');
const screenTimeRoutes = require('./routes/screenTimeRoutes');
const helpRoutes = require('./routes/helpRoutes');

const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 5000;

// Performance Middleware: Gzip/Brotli compression for all JSON responses (skip SSE stream)
app.use(
  compression({
    filter: (req, res) => {
      if (req.path === '/api/sync/stream') return false;
      return compression.filter(req, res);
    },
  })
);

// Real-time SSE clients for instant cross-device sync
const sseClients = new Set();
const broadcastSync = (payload) => {
  const msg = `event: sync\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(msg);
    } catch {
      sseClients.delete(client);
    }
  }
};

// Middleware
app.use(
  cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 86400,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// Detailed API Call Logger: Prints API path in console for every request
app.use((req, res, next) => {
  const start = Date.now();
  const timestamp = new Date().toLocaleTimeString();
  const apiPath = req.originalUrl || req.url;

  console.log(`\n➡️  [${timestamp}] API CALL: ${req.method} ${apiPath}`);

  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`⬅️  [${timestamp}] COMPLETED: ${req.method} ${apiPath} | Status: ${res.statusCode} (${duration}ms)`);
    if (
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) &&
      res.statusCode < 400 &&
      apiPath.startsWith('/api') &&
      !apiPath.startsWith('/api/auth')
    ) {
      cacheManager.invalidateDashboard(req.userId);
      if (apiPath.startsWith('/api/tasks')) cacheManager.invalidateTasks(req.userId);
      else if (apiPath.startsWith('/api/work-sessions')) cacheManager.invalidateWorkSessions(req.userId);
      else if (apiPath.startsWith('/api/habits')) cacheManager.invalidateHabits(req.userId);
      else if (apiPath.startsWith('/api/events')) cacheManager.invalidateEvents(req.userId);
      else if (apiPath.startsWith('/api/deviations')) cacheManager.invalidateDeviations(req.userId);
      else if (apiPath.startsWith('/api/requests')) cacheManager.invalidateWorkRequests(req.userId);
      else if (apiPath.startsWith('/api/knowledge')) cacheManager.invalidateKnowledge(req.userId);
      else if (apiPath.startsWith('/api/thoughts')) cacheManager.delPattern('thoughts_');
      broadcastSync({ method: req.method, path: apiPath, ts: Date.now() });
    }
  });

  next();
});

// Real-time Server-Sent Events (SSE) endpoint for instant web sync when mobile mutates data
app.get('/api/sync/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  res.write(`event: connected\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`);
  sseClients.add(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
      sseClients.delete(res);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(res);
  });
});

// Welcome root route
app.get('/', (req, res) => {
  res.json({
    message: '🚀 MySchedule Backend API is running with Neon PostgreSQL & Sequelize',
    docs: {
      health: '/api/health',
      dbStatus: '/api/db-status',
      auth: {
        signup: 'POST /api/auth/signup',
        login: 'POST /api/auth/login',
        demo: 'POST /api/auth/demo',
        logout: 'POST /api/auth/logout',
        me: 'GET /api/auth/me',
        profile: 'PUT /api/auth/profile',
      },
      categories: '/api/categories',
      tasks: '/api/tasks',
      events: '/api/events',
      goals: '/api/goals',
      reports: '/api/reports',
      notifications: '/api/notifications',
      settings: '/api/settings',
      user: '/api/user',
    },
  });
});

// API Routes
app.use('/api', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/v1/auth', authRoutes);


// Business Resource Routes
app.use('/api/categories', categoryRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/goals', goalRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/settings', settingRoutes);
app.use('/api/user', userRoutes);
app.use('/api/work-sessions', workSessionRoutes);
app.use('/api/deviations', scheduleDeviationRoutes);
app.use('/api/requests', workRequestRoutes);
app.use('/api/thoughts', thoughtRoutes);
app.use('/api/knowledge', knowledgeRoutes);
app.use('/api/habits', habitRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/plans', planRoutes);
app.use('/api/sections', sectionRoutes);
app.use('/api/topics', topicRoutes);
app.use('/api/curriculum-import', curriculumImportRoutes);
app.use('/api/screen-time', screenTimeRoutes);
app.use('/api/help', helpRoutes);

// Root Status Endpoint
app.get('/', (req, res) => {
  res.json({
    status: 'online',
    message: 'MySchedule Backend API is running',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

// 404 & Error Handlers
app.use(notFoundHandler);
app.use(errorHandler);

// Database connection helper (idempotent for serverless & local)
let dbInitPromise = null;
const initDatabase = async () => {
  if (!dbInitPromise) {
    dbInitPromise = (async () => {
      try {
        console.log('🔄 Connecting to Neon PostgreSQL database...');
        await sequelize.authenticate();
        console.log('✅ Connected to Neon PostgreSQL successfully!');
        return true;
      } catch (err) {
        console.error('❌ Database connection error:', err.message);
        dbInitPromise = null;
        return false;
      }
    })();
  }
  return dbInitPromise;
};

// Ensure DB connection is initiated on requests
app.use(async (req, res, next) => {
  try {
    await initDatabase();
  } catch (err) {
    // continue to handler
  }
  next();
});

// Start Server locally if not running on Vercel
if (!process.env.VERCEL) {
  const startLocalServer = async () => {
    try {
      await initDatabase();

      try {
        await sequelize.query('DROP TABLE IF EXISTS permissions CASCADE;');
        await sequelize.query('DROP TABLE IF EXISTS module_masters CASCADE;');
        await sequelize.query('DROP TABLE IF EXISTS roles CASCADE;');
        await sequelize.query('ALTER TABLE users DROP COLUMN IF EXISTS "roleId";');
        await sequelize.query('ALTER TABLE users DROP COLUMN IF EXISTS "role";');
        await sequelize.query('ALTER TABLE tasks ADD COLUMN IF NOT EXISTS "color" VARCHAR(255);');
        await sequelize.query('ALTER TABLE topics ADD COLUMN IF NOT EXISTS "isCompleted" BOOLEAN DEFAULT false;');
        await sequelize.query('ALTER TABLE subtopics ADD COLUMN IF NOT EXISTS "isCompleted" BOOLEAN DEFAULT false;');
        await sequelize.query('ALTER TABLE subtopics ADD COLUMN IF NOT EXISTS "parentSubtopicId" VARCHAR(255);');
      } catch (cleanupErr) {
        // safe ignore if already cleaned
      }

      await sequelize.sync();
      console.log('✅ Sequelize models synchronized with database tables.');

      await optimizeDatabase();

      app.listen(PORT, () => {
        console.log(`\n==================================================`);
        console.log(`🚀 Server running on: http://localhost:${PORT}`);
        console.log(`📡 Environment: ${process.env.NODE_ENV || 'development'}`);
        console.log(`🐘 Database: Neon Serverless PostgreSQL`);
        console.log(`==================================================\n`);

        // Non-blocking background cache warm-up so first browser request is instant
        setImmediate(async () => {
          try {
            const activeSessions = await db.UserSession.findAll({
              where: { deletedAt: null },
              attributes: ['userId'],
              group: ['userId'],
              raw: true,
            });
            for (const s of activeSessions) {
              if (!s.userId) continue;
              const userWhere = { userId: s.userId };
              const [
                tasks, categories, goals, events, workSessions,
                deviations, requests, reports, activeWorkSession, settingRow,
              ] = await Promise.all([
                db.Task.findAll({ where: userWhere, order: [['date', 'DESC']], raw: true }).catch(() => []),
                db.Category.findAll({ where: userWhere, raw: true }).catch(() => []),
                db.Goal.findAll({ where: userWhere, raw: true }).catch(() => []),
                db.Event.findAll({ where: userWhere, order: [['date', 'ASC']], raw: true }).catch(() => []),
                db.WorkSession.findAll({ where: userWhere, order: [['createdAt', 'DESC']], raw: true }).catch(() => []),
                db.ScheduleDeviation.findAll({ where: userWhere, order: [['date', 'DESC']], raw: true }).catch(() => []),
                db.WorkRequest.findAll({ where: userWhere, order: [['createdAt', 'DESC']], raw: true }).catch(() => []),
                db.DailyReport.findAll({ where: userWhere, order: [['date', 'DESC']], raw: true }).catch(() => []),
                db.ActiveWorkSession.findOne({ where: userWhere, order: [['updatedAt', 'DESC']], raw: true }).catch(() => null),
                db.Setting.findOne({ where: userWhere, raw: true }).catch(() => null),
              ]);
              cacheManager.set(`dashboard_bootstrap_${s.userId}`, {
                tasks, categories, goals, events, workSessions,
                deviations, requests, reports, activeWorkSession, settings: settingRow,
              }, 300);
            }
            console.log(`⚡ Warmed bootstrap cache for ${activeSessions.length} active user(s).`);
          } catch (warmErr) {
            // non-fatal
          }
        });
      });
    } catch (error) {
      console.error('❌ Failed to start local server:', error);
    }
  };

  startLocalServer();
}

module.exports = app;

