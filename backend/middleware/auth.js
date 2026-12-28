const jwt = require('jsonwebtoken');
const { User, UserSession } = require('../models');
const cacheManager = require('../utils/cacheManager');

const JWT_SECRET = process.env.JWT_SECRET || 'myschedule_neon_super_secret_jwt_key_2026';
const AUTH_CACHE_TTL_SEC = 300;
const HEARTBEAT_INTERVAL_MS = 60 * 1000;
const lastHeartbeatMap = new Map();

function invalidateAuthCache(sessionId, userId) {
  if (sessionId) {
    cacheManager.del(`auth_session_${sessionId}`);
    lastHeartbeatMap.delete(sessionId);
  }
  if (userId) {
    cacheManager.del(`auth_user_${userId}`);
  }
}

/**
 * Strict token & session authentication middleware (authenticateUser)
 *
 * Uses short-TTL in-memory caching for User and UserSession and throttled
 * non-blocking heartbeat updates so authenticated requests don't pay
 * 3 sequential DB round-trips per call.
 */
const authenticateUser = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.split(' ')[1]
        : typeof req.query?.token === 'string' && req.query.token.trim()
        ? req.query.token.trim()
        : null;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please provide a valid Bearer token.',
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (err) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired token. Please log in again.',
      });
    }

    const sessionCacheKey = decoded.sessionId ? `auth_session_${decoded.sessionId}` : null;
    const userCacheKey = `auth_user_${decoded.id}`;

    let session = sessionCacheKey ? cacheManager.get(sessionCacheKey) : null;
    let user = cacheManager.get(userCacheKey);

    const needSession = Boolean(decoded.sessionId && !session);
    const needUser = !user;

    if (needSession || needUser) {
      const [fetchedSession, fetchedUser] = await Promise.all([
        needSession
          ? UserSession.findOne({ where: { id: decoded.sessionId, deletedAt: null } })
          : Promise.resolve(session),
        needUser
          ? User.findByPk(decoded.id)
          : Promise.resolve(user),
      ]);
      session = fetchedSession;
      user = fetchedUser;

      if (needSession && session) {
        cacheManager.set(sessionCacheKey, session, AUTH_CACHE_TTL_SEC);
      }
      if (needUser && user) {
        cacheManager.set(userCacheKey, user, AUTH_CACHE_TTL_SEC);
      }
    }

    if (decoded.sessionId && !session) {
      return res.status(401).json({
        success: false,
        message: 'Session has been invalidated or expired. Please sign in again.',
      });
    }

    if (session) {
      const now = Date.now();
      const lastBeat = lastHeartbeatMap.get(session.id) || 0;
      if (now - lastBeat > HEARTBEAT_INTERVAL_MS) {
        lastHeartbeatMap.set(session.id, now);
        UserSession.update({ activeDate: new Date() }, { where: { id: session.id } }).catch(() => {});
      }
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User account not found or has been removed.',
      });
    }

    if (user.status === 'Inactive') {
      return res.status(401).json({
        success: false,
        message: 'Your account has been deactivated. Please contact an administrator.',
      });
    }

    req.user = user;
    req.userId = user.id;
    req.session = session;

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Optional authentication middleware: attaches req.user if token is present,
 * but allows unauthenticated requests to proceed.
 */
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        const user = await User.findByPk(decoded.id);
        if (user && user.status !== 'Inactive') {
          req.user = user;
          req.userId = user.id;
        }
      } catch (err) {
        // Token invalid, ignore for optional auth
      }
    }
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = {
  authenticateUser,
  authRequired: authenticateUser, // Backward compatibility alias
  optionalAuth,
  invalidateAuthCache,
  JWT_SECRET,
};
