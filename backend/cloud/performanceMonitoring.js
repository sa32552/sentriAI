const Parse = require('parse/node');
const os = require('os');
const config = require('../config/parse_config');

// Cloud Functions for System Performance Monitoring

/**
 * Get real-time performance metrics
 */
Parse.Cloud.define('getPerformanceMetrics', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view performance metrics');
  }

  try {
    const metrics = {
      timestamp: new Date(),
      system: await getSystemMetrics(),
      application: await getApplicationMetrics(),
      database: await getDatabaseMetrics(),
      network: await getNetworkMetrics()
    };

    return metrics;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get system metrics
 */
async function getSystemMetrics() {
  try {
    const metrics = {
      cpu: {
        usage: process.cpuUsage(),
        cores: os.cpus().length,
        loadAverage: os.loadavg()
      },
      memory: {
        total: os.totalmem(),
        free: os.freemem(),
        used: os.totalmem() - os.freemem(),
        usagePercent: ((os.totalmem() - os.freemem()) / os.totalmem()) * 100
      },
      uptime: {
        process: process.uptime(),
        system: os.uptime()
      }
    };

    return metrics;
  } catch (error) {
    return {
      error: `Failed to get system metrics: ${error.message}`
    };
  }
}

/**
 * Get application metrics
 */
async function getApplicationMetrics() {
  try {
    const metrics = {
      requests: await getRequestMetrics(),
      errors: await getErrorMetrics(),
      performance: await getPerformanceMetrics()
    };

    return metrics;
  } catch (error) {
    return {
      error: `Failed to get application metrics: ${error.message}`
    };
  }
}

/**
 * Get request metrics
 */
async function getRequestMetrics() {
  try {
    const AuditLog = Parse.Object.extend('AuditLog');
    const query = new Parse.Query(AuditLog);

    const now = new Date();
    const oneMinuteAgo = new Date(now.getTime() - 60000);
    const oneHourAgo = new Date(now.getTime() - 3600000);

    // Requests in last minute
    query.greaterThanOrEqualTo('createdAt', oneMinuteAgo);
    const requestsLastMinute = await query.count({ useMasterKey: true });

    // Requests in last hour
    query.greaterThanOrEqualTo('createdAt', oneHourAgo);
    const requestsLastHour = await query.count({ useMasterKey: true });

    return {
      lastMinute: requestsLastMinute,
      lastHour: requestsLastHour,
      averagePerSecond: requestsLastMinute / 60
    };
  } catch (error) {
    return {
      error: `Failed to get request metrics: ${error.message}`
    };
  }
}

/**
 * Get error metrics
 */
async function getErrorMetrics() {
  try {
    const AuditLog = Parse.Object.extend('AuditLog');
    const query = new Parse.Query(AuditLog);

    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 3600000);
    const oneDayAgo = new Date(now.getTime() - 86400000);

    // Errors in last hour
    query.equalTo('action', 'ERROR');
    query.greaterThanOrEqualTo('createdAt', oneHourAgo);
    const errorsLastHour = await query.count({ useMasterKey: true });

    // Errors in last day
    query.equalTo('action', 'ERROR');
    query.greaterThanOrEqualTo('createdAt', oneDayAgo);
    const errorsLastDay = await query.count({ useMasterKey: true });

    return {
      lastHour: errorsLastHour,
      lastDay: errorsLastDay,
      errorRate: errorsLastHour / 3600 // errors per second
    };
  } catch (error) {
    return {
      error: `Failed to get error metrics: ${error.message}`
    };
  }
}

/**
 * Get performance metrics
 */
async function getPerformanceMetrics() {
  try {
    const metrics = {
      responseTime: await getAverageResponseTime(),
      throughput: await getThroughput(),
      concurrency: await getConcurrency()
    };

    return metrics;
  } catch (error) {
    return {
      error: `Failed to get performance metrics: ${error.message}`
    };
  }
}

/**
 * Get average response time
 */
async function getAverageResponseTime() {
  try {
    const AuditLog = Parse.Object.extend('AuditLog');
    const query = new Parse.Query(AuditLog);

    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 3600000);

    query.greaterThanOrEqualTo('createdAt', oneHourAgo);
    query.equalTo('action', 'API_REQUEST');
    query.limit(1000);

    const logs = await query.find({ useMasterKey: true });

    if (logs.length === 0) {
      return {
        average: 0,
        p50: 0,
        p95: 0,
        p99: 0
      };
    }

    // Calculate response time percentiles
    const responseTimes = logs.map(log => {
      const details = log.get('details') || {};
      return details.responseTime || 0;
    }).sort((a, b) => a - b);

    const average = responseTimes.reduce((sum, time) => sum + time, 0) / responseTimes.length;
    const p50 = responseTimes[Math.floor(responseTimes.length * 0.5)];
    const p95 = responseTimes[Math.floor(responseTimes.length * 0.95)];
    const p99 = responseTimes[Math.floor(responseTimes.length * 0.99)];

    return {
      average,
      p50,
      p95,
      p99
    };
  } catch (error) {
    return {
      error: `Failed to get response time metrics: ${error.message}`
    };
  }
}

/**
 * Get throughput
 */
async function getThroughput() {
  try {
    const AuditLog = Parse.Object.extend('AuditLog');
    const query = new Parse.Query(AuditLog);

    const now = new Date();
    const oneMinuteAgo = new Date(now.getTime() - 60000);
    const oneHourAgo = new Date(now.getTime() - 3600000);

    // Requests in last minute
    query.greaterThanOrEqualTo('createdAt', oneMinuteAgo);
    const requestsLastMinute = await query.count({ useMasterKey: true });

    // Requests in last hour
    query.greaterThanOrEqualTo('createdAt', oneHourAgo);
    const requestsLastHour = await query.count({ useMasterKey: true });

    return {
      requestsPerMinute: requestsLastMinute,
      requestsPerHour: requestsLastHour,
      requestsPerSecond: requestsLastMinute / 60
    };
  } catch (error) {
    return {
      error: `Failed to get throughput metrics: ${error.message}`
    };
  }
}

/**
 * Get concurrency
 */
async function getConcurrency() {
  try {
    const Session = Parse.Object.extend('Session');
    const query = new Parse.Query(Session);

    const now = new Date();
    const oneMinuteAgo = new Date(now.getTime() - 60000);

    query.equalTo('isActive', true);
    query.greaterThanOrEqualTo('lastActivityAt', oneMinuteAgo);
    const activeSessions = await query.count({ useMasterKey: true });

    return {
      activeConnections: activeSessions,
      timestamp: now
    };
  } catch (error) {
    return {
      error: `Failed to get concurrency metrics: ${error.message}`
    };
  }
}

/**
 * Get database metrics
 */
async function getDatabaseMetrics() {
  try {
    const metrics = {
      connections: await getDatabaseConnections(),
      queries: await getDatabaseQueries(),
      performance: await getDatabasePerformance()
    };

    return metrics;
  } catch (error) {
    return {
      error: `Failed to get database metrics: ${error.message}`
    };
  }
}

/**
 * Get database connections
 */
async function getDatabaseConnections() {
  try {
    const Session = Parse.Object.extend('Session');
    const query = new Parse.Query(Session);

    const now = new Date();
    const oneMinuteAgo = new Date(now.getTime() - 60000);

    query.equalTo('isActive', true);
    query.greaterThanOrEqualTo('lastActivityAt', oneMinuteAgo);
    const activeSessions = await query.count({ useMasterKey: true });

    return {
      active: activeSessions,
      timestamp: now
    };
  } catch (error) {
    return {
      error: `Failed to get database connections: ${error.message}`
    };
  }
}

/**
 * Get database queries
 */
async function getDatabaseQueries() {
  try {
    const AuditLog = Parse.Object.extend('AuditLog');
    const query = new Parse.Query(AuditLog);

    const now = new Date();
    const oneMinuteAgo = new Date(now.getTime() - 60000);
    const oneHourAgo = new Date(now.getTime() - 3600000);

    // Queries in last minute
    query.matches('action', 'DB_QUERY');
    query.greaterThanOrEqualTo('createdAt', oneMinuteAgo);
    const queriesLastMinute = await query.count({ useMasterKey: true });

    // Queries in last hour
    query.greaterThanOrEqualTo('createdAt', oneHourAgo);
    const queriesLastHour = await query.count({ useMasterKey: true });

    return {
      lastMinute: queriesLastMinute,
      lastHour: queriesLastHour,
      averagePerSecond: queriesLastMinute / 60
    };
  } catch (error) {
    return {
      error: `Failed to get database query metrics: ${error.message}`
    };
  }
}

/**
 * Get database performance
 */
async function getDatabasePerformance() {
  try {
    const AuditLog = Parse.Object.extend('AuditLog');
    const query = new Parse.Query(AuditLog);

    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 3600000);

    query.matches('action', 'DB_QUERY');
    query.greaterThanOrEqualTo('createdAt', oneHourAgo);
    query.limit(1000);

    const logs = await query.find({ useMasterKey: true });

    if (logs.length === 0) {
      return {
        averageQueryTime: 0,
        slowQueries: 0,
        failedQueries: 0
      };
    }

    // Calculate query performance
    const queryTimes = logs.map(log => {
      const details = log.get('details') || {};
      return details.queryTime || 0;
    }).sort((a, b) => a - b);

    const averageQueryTime = queryTimes.reduce((sum, time) => sum + time, 0) / queryTimes.length;
    const slowQueries = queryTimes.filter(time => time > 1000).length; // Queries taking more than 1 second
    const failedQueries = logs.filter(log => {
      const details = log.get('details') || {};
      return details.status === 'failed';
    }).length;

    return {
      averageQueryTime,
      slowQueries,
      failedQueries,
      p95: queryTimes[Math.floor(queryTimes.length * 0.95)],
      p99: queryTimes[Math.floor(queryTimes.length * 0.99)]
    };
  } catch (error) {
    return {
      error: `Failed to get database performance metrics: ${error.message}`
    };
  }
}

/**
 * Get network metrics
 */
async function getNetworkMetrics() {
  try {
    const metrics = {
      bandwidth: await getBandwidthMetrics(),
      latency: await getLatencyMetrics(),
      connections: await getConnectionMetrics()
    };

    return metrics;
  } catch (error) {
    return {
      error: `Failed to get network metrics: ${error.message}`
    };
  }
}

/**
 * Get bandwidth metrics
 */
async function getBandwidthMetrics() {
  try {
    const AuditLog = Parse.Object.extend('AuditLog');
    const query = new Parse.Query(AuditLog);

    const now = new Date();
    const oneMinuteAgo = new Date(now.getTime() - 60000);

    query.matches('action', 'NETWORK_BANDWIDTH');
    query.greaterThanOrEqualTo('createdAt', oneMinuteAgo);
    query.limit(60);

    const logs = await query.find({ useMasterKey: true });

    if (logs.length === 0) {
      return {
        upload: 0,
        download: 0,
        total: 0
      };
    }

    const bandwidthData = logs.map(log => {
      const details = log.get('details') || {};
      return details;
    });

    const upload = bandwidthData.reduce((sum, data) => sum + (data.upload || 0), 0);
    const download = bandwidthData.reduce((sum, data) => sum + (data.download || 0), 0);

    return {
      upload: upload / bandwidthData.length,
      download: download / bandwidthData.length,
      total: (upload + download) / bandwidthData.length
    };
  } catch (error) {
    return {
      error: `Failed to get bandwidth metrics: ${error.message}`
    };
  }
}

/**
 * Get latency metrics
 */
async function getLatencyMetrics() {
  try {
    const AuditLog = Parse.Object.extend('AuditLog');
    const query = new Parse.Query(AuditLog);

    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 3600000);

    query.matches('action', 'NETWORK_LATENCY');
    query.greaterThanOrEqualTo('createdAt', oneHourAgo);
    query.limit(1000);

    const logs = await query.find({ useMasterKey: true });

    if (logs.length === 0) {
      return {
        average: 0,
        p50: 0,
        p95: 0,
        p99: 0
      };
    }

    const latencies = logs.map(log => {
      const details = log.get('details') || {};
      return details.latency || 0;
    }).sort((a, b) => a - b);

    const average = latencies.reduce((sum, latency) => sum + latency, 0) / latencies.length;
    const p50 = latencies[Math.floor(latencies.length * 0.5)];
    const p95 = latencies[Math.floor(latencies.length * 0.95)];
    const p99 = latencies[Math.floor(latencies.length * 0.99)];

    return {
      average,
      p50,
      p95,
      p99
    };
  } catch (error) {
    return {
      error: `Failed to get latency metrics: ${error.message}`
    };
  }
}

/**
 * Get connection metrics
 */
async function getConnectionMetrics() {
  try {
    const Session = Parse.Object.extend('Session');
    const query = new Parse.Query(Session);

    const now = new Date();
    const oneMinuteAgo = new Date(now.getTime() - 60000);

    query.equalTo('isActive', true);
    query.greaterThanOrEqualTo('createdAt', oneMinuteAgo);
    const recentSessions = await query.find({ useMasterKey: true });

    if (recentSessions.length === 0) {
      return {
        total: 0,
        byType: {},
        byLocation: {}
      };
    }

    // Group sessions by type and location
    const byType = {};
    const byLocation = {};

    for (const session of recentSessions) {
      const deviceInfo = session.get('deviceInfo') || {};
      const type = deviceInfo.type || 'unknown';
      const location = session.get('location') || {};
      const locationKey = `${location.country}-${location.city}`;

      byType[type] = (byType[type] || 0) + 1;
      byLocation[locationKey] = (byLocation[locationKey] || 0) + 1;
    }

    return {
      total: recentSessions.length,
      byType,
      byLocation
    };
  } catch (error) {
    return {
      error: `Failed to get connection metrics: ${error.message}`
    };
  }
});

/**
 * Create performance alert
 */
Parse.Cloud.define('createPerformanceAlert', async (request) => {
  const user = request.user;
  const { 
    metricType, 
    metricName, 
    currentValue, 
    threshold, 
    severity 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create performance alerts');
  }

  if (!metricType || !metricName || !currentValue || !threshold || !severity) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Metric type, name, current value, threshold and severity are required');
  }

  try {
    // Create performance alert record
    const PerformanceAlert = Parse.Object.extend('PerformanceAlert');
    const alert = new PerformanceAlert();

    alert.set('metricType', metricType); // 'system', 'application', 'database', 'network'
    alert.set('metricName', metricName);
    alert.set('currentValue', currentValue);
    alert.set('threshold', threshold);
    alert.set('severity', severity);
    alert.set('status', 'open');
    alert.set('createdBy', user.id);
    alert.set('createdAt', new Date());

    await alert.save(null, { useMasterKey: true });

    // Send notifications based on severity
    await sendPerformanceAlertNotifications(alert, user);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'PERFORMANCE_ALERT_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      alertId: alert.id,
      metricType,
      metricName,
      currentValue,
      threshold,
      severity
    });
    await auditLog.save(null, { useMasterKey: true });

    return alert.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});
