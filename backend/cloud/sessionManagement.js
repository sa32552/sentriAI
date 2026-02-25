const Parse = require('parse/node');
const crypto = require('crypto');
const config = require('../config/parse_config');

// Cloud Functions for Session and Connection Management

/**
 * Create session
 */
Parse.Cloud.define('createSession', async (request) => {
  const user = request.user;
  const { deviceInfo, location, ipAddress } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    // Create session record
    const Session = Parse.Object.extend('Session');
    const session = new Session();

    session.set('userId', user.id);
    session.set('userEmail', user.getEmail());
    if (deviceInfo) {
      session.set('deviceInfo', deviceInfo);
    }
    if (location) {
      session.set('location', location);
    }
    if (ipAddress) {
      session.set('ipAddress', ipAddress);
    }
    session.set('isActive', true);
    session.set('createdAt', new Date());
    session.set('lastActivityAt', new Date());
    session.set('expiresAt', new Date(Date.now() + config.parse.sessionLength * 1000));

    await session.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SESSION_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      sessionId: session.id,
      deviceInfo,
      location,
      ipAddress
    });
    await auditLog.save(null, { useMasterKey: true });

    return session.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get active sessions
 */
Parse.Cloud.define('getActiveSessions', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const Session = Parse.Object.extend('Session');
    const query = new Parse.Query(Session);

    query.equalTo('userId', user.id);
    query.equalTo('isActive', true);
    query.greaterThanOrEqualTo('expiresAt', new Date());
    query.descending('createdAt');

    const results = await query.find({ useMasterKey: true });
    return results.map(s => s.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Terminate session
 */
Parse.Cloud.define('terminateSession', async (request) => {
  const user = request.user;
  const { sessionId, reason } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!sessionId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Session ID is required');
  }

  try {
    const Session = Parse.Object.extend('Session');
    const query = new Parse.Query(Session);
    const session = await query.get(sessionId, { useMasterKey: true });

    if (!session) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Session not found');
    }

    // Check if user owns the session or is admin
    const adminRole = await checkUserRole(user, 'admin');
    if (session.get('userId') !== user.id && !adminRole) {
      throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to terminate this session');
    }

    session.set('isActive', false);
    session.set('terminatedAt', new Date());
    session.set('terminatedBy', user.id);
    if (reason) {
      session.set('terminationReason', reason);
    }

    await session.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SESSION_TERMINATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      sessionId,
      sessionUserId: session.get('userId'),
      reason
    });
    await auditLog.save(null, { useMasterKey: true });

    return { success: true };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Terminate all sessions
 */
Parse.Cloud.define('terminateAllSessions', async (request) => {
  const user = request.user;
  const { userId, reason } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role or is terminating own sessions
  const adminRole = await checkUserRole(user, 'admin');
  const targetUserId = userId || user.id;

  if (targetUserId !== user.id && !adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to terminate these sessions');
  }

  try {
    const Session = Parse.Object.extend('Session');
    const query = new Parse.Query(Session);

    query.equalTo('userId', targetUserId);
    query.equalTo('isActive', true);

    const sessions = await query.find({ useMasterKey: true });

    for (const session of sessions) {
      session.set('isActive', false);
      session.set('terminatedAt', new Date());
      session.set('terminatedBy', user.id);
      if (reason) {
        session.set('terminationReason', reason);
      }
      await session.save(null, { useMasterKey: true });
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'ALL_SESSIONS_TERMINATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      targetUserId,
      sessionsTerminated: sessions.length,
      reason
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      success: true,
      sessionsTerminated: sessions.length
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update session activity
 */
Parse.Cloud.define('updateSessionActivity', async (request) => {
  const user = request.user;
  const { sessionId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!sessionId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Session ID is required');
  }

  try {
    const Session = Parse.Object.extend('Session');
    const query = new Parse.Query(Session);
    const session = await query.get(sessionId, { useMasterKey: true });

    if (!session) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Session not found');
    }

    // Check if session belongs to user
    if (session.get('userId') !== user.id) {
      throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'Session does not belong to this user');
    }

    // Update session activity
    session.set('lastActivityAt', new Date());

    // Extend session expiry if needed
    const expiresAt = session.get('expiresAt');
    if (new Date() > expiresAt) {
      session.set('expiresAt', new Date(Date.now() + config.parse.sessionLength * 1000));
    }

    await session.save(null, { useMasterKey: true });

    return session.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Check for suspicious sessions
 */
Parse.Cloud.define('checkSuspiciousSessions', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to check suspicious sessions');
  }

  try {
    const Session = Parse.Object.extend('Session');
    const query = new Parse.Query(Session);

    query.equalTo('isActive', true);
    query.greaterThanOrEqualTo('createdAt', new Date(Date.now() - 24 * 60 * 60 * 1000)); // Last 24 hours
    query.descending('createdAt');
    query.limit(100);

    const sessions = await query.find({ useMasterKey: true });

    // Analyze sessions for suspicious patterns
    const suspiciousSessions = analyzeSuspiciousPatterns(sessions);

    // Create alerts for suspicious sessions
    for (const suspiciousSession of suspiciousSessions) {
      await createSuspiciousSessionAlert(suspiciousSession, user);
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SUSPICIOUS_SESSIONS_CHECKED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      totalSessions: sessions.length,
      suspiciousSessionsCount: suspiciousSessions.length
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      totalSessions: sessions.length,
      suspiciousSessions,
      checkedAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Analyze suspicious patterns
 */
function analyzeSuspiciousPatterns(sessions) {
  const suspiciousSessions = [];
  const userSessions = {};
  const ipSessions = {};
  const locationSessions = {};

  // Group sessions by user, IP, and location
  for (const session of sessions) {
    const userId = session.get('userId');
    const ipAddress = session.get('ipAddress');
    const location = session.get('location');

    if (!userSessions[userId]) {
      userSessions[userId] = [];
    }
    userSessions[userId].push(session);

    if (ipAddress) {
      if (!ipSessions[ipAddress]) {
        ipSessions[ipAddress] = [];
      }
      ipSessions[ipAddress].push(session);
    }

    if (location) {
      const locationKey = `${location.country}-${location.city}`;
      if (!locationSessions[locationKey]) {
        locationSessions[locationKey] = [];
      }
      locationSessions[locationKey].push(session);
    }
  }

  // Check for suspicious patterns
  for (const [userId, sessions] of Object.entries(userSessions)) {
    // Multiple concurrent sessions from same user
    if (sessions.length > 3) {
      suspiciousSessions.push({
        sessionId: sessions[0].id,
        userId,
        reason: 'multiple_concurrent_sessions',
        details: `User has ${sessions.length} concurrent sessions`,
        severity: 'medium'
      });
    }
  }

  for (const [ipAddress, sessions] of Object.entries(ipSessions)) {
    // Multiple sessions from same IP
    if (sessions.length > 5) {
      suspiciousSessions.push({
        sessionId: sessions[0].id,
        ipAddress,
        reason: 'multiple_sessions_from_same_ip',
        details: `${sessions.length} sessions from IP ${ipAddress}`,
        severity: 'high'
      });
    }
  }

  for (const [locationKey, sessions] of Object.entries(locationSessions)) {
    // Rapid location changes
    if (sessions.length > 3) {
      suspiciousSessions.push({
        sessionId: sessions[0].id,
        locationKey,
        reason: 'rapid_location_changes',
        details: `${sessions.length} sessions from location ${locationKey}`,
        severity: 'medium'
      });
    }
  }

  return suspiciousSessions;
}

/**
 * Create suspicious session alert
 */
async function createSuspiciousSessionAlert(suspiciousSession, user) {
  try {
    const Alert = Parse.Object.extend('Alert');
    const alert = new Alert();

    alert.set('type', 'security');
    alert.set('severity', suspiciousSession.severity);
    alert.set('title', 'Suspicious Session Detected');
    alert.set('description', suspiciousSession.details);
    alert.set('userId', user.id);
    alert.set('isResolved', false);
    alert.set('metadata', {
      sessionId: suspiciousSession.sessionId,
      reason: suspiciousSession.reason
    });

    await alert.save(null, { useMasterKey: true });
  } catch (error) {
    console.error('Error creating suspicious session alert:', error);
  }
}

/**
 * Get session statistics
 */
Parse.Cloud.define('getSessionStats', async (request) => {
  const user = request.user;
  const { timeframe } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view session statistics');
  }

  try {
    const Session = Parse.Object.extend('Session');
    const query = new Parse.Query(Session);

    // Set timeframe
    const timeframes = {
      '1h': 1 * 60 * 60 * 1000,
      '24h': 24 * 60 * 60 * 1000,
      '7d': 7 * 24 * 60 * 60 * 1000,
      '30d': 30 * 24 * 60 * 60 * 1000
    };

    const timeframeMs = timeframes[timeframe] || timeframes['24h'];
    query.greaterThanOrEqualTo('createdAt', new Date(Date.now() - timeframeMs));

    const sessions = await query.find({ useMasterKey: true });

    // Calculate statistics
    const stats = calculateSessionStatistics(sessions);

    return {
      timeframe,
      ...stats,
      generatedAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Calculate session statistics
 */
function calculateSessionStatistics(sessions) {
  const stats = {
    totalSessions: sessions.length,
    activeSessions: 0,
    terminatedSessions: 0,
    expiredSessions: 0,
    uniqueUsers: new Set(),
    uniqueIPs: new Set(),
    uniqueLocations: new Set(),
    averageDuration: 0,
    deviceTypes: {}
  };

  for (const session of sessions) {
    if (session.get('isActive')) {
      stats.activeSessions++;
    } else if (session.get('terminatedAt')) {
      stats.terminatedSessions++;
    } else {
      stats.expiredSessions++;
    }

    stats.uniqueUsers.add(session.get('userId'));

    const ipAddress = session.get('ipAddress');
    if (ipAddress) {
      stats.uniqueIPs.add(ipAddress);
    }

    const location = session.get('location');
    if (location) {
      stats.uniqueLocations.add(`${location.country}-${location.city}`);
    }

    const deviceInfo = session.get('deviceInfo');
    if (deviceInfo && deviceInfo.type) {
      stats.deviceTypes[deviceInfo.type] = (stats.deviceTypes[deviceInfo.type] || 0) + 1;
    }
  }

  // Convert Sets to arrays
  stats.uniqueUsers = Array.from(stats.uniqueUsers);
  stats.uniqueIPs = Array.from(stats.uniqueIPs);
  stats.uniqueLocations = Array.from(stats.uniqueLocations);

  return stats;
}
