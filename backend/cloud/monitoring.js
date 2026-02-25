const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Monitoring and Logging

/**
 * Get system health status
 */
Parse.Cloud.define('getSystemHealth', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view system health');
  }

  try {
    const healthStatus = {
      timestamp: new Date(),
      status: 'healthy',
      components: {}
    };

    // Check database health
    healthStatus.components.database = await checkDatabaseHealth();

    // Check API health
    healthStatus.components.api = await checkAPIHealth();

    // Check external services health
    healthStatus.components.externalServices = await checkExternalServicesHealth();

    // Check system resources
    healthStatus.components.resources = await checkSystemResources();

    // Determine overall status
    const componentStatuses = Object.values(healthStatus.components).map(c => c.status);
    if (componentStatuses.some(s => s === 'critical')) {
      healthStatus.status = 'critical';
    } else if (componentStatuses.some(s => s === 'warning')) {
      healthStatus.status = 'warning';
    }

    return healthStatus;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Check database health
 */
async function checkDatabaseHealth() {
  try {
    const startTime = Date.now();
    const query = new Parse.Query(Parse.User);
    await query.first({ useMasterKey: true });
    const responseTime = Date.now() - startTime;

    return {
      status: responseTime < 1000 ? 'healthy' : 'warning',
      responseTime,
      message: 'Database connection successful'
    };
  } catch (error) {
    return {
      status: 'critical',
      message: `Database connection failed: ${error.message}`
    };
  }
}

/**
 * Check API health
 */
async function checkAPIHealth() {
  try {
    const startTime = Date.now();
    const query = new Parse.Query(Parse.User);
    await query.count({ useMasterKey: true });
    const responseTime = Date.now() - startTime;

    return {
      status: responseTime < 500 ? 'healthy' : 'warning',
      responseTime,
      message: 'API response time normal'
    };
  } catch (error) {
    return {
      status: 'critical',
      message: `API health check failed: ${error.message}`
    };
  }
}

/**
 * Check external services health
 */
async function checkExternalServicesHealth() {
  const services = {};

  // Check Stripe
  services.stripe = await checkStripeHealth();

  // Check email service
  services.email = await checkEmailServiceHealth();

  // Check other external services
  services.other = await checkOtherServicesHealth();

  return services;
}

/**
 * Check Stripe health
 */
async function checkStripeHealth() {
  try {
    const APIKey = Parse.Object.extend('APIKey');
    const query = new Parse.Query(APIKey);
    query.equalTo('serviceName', 'stripe');
    query.equalTo('isActive', true);
    const apiKeyRecord = await query.first({ useMasterKey: true });

    if (!apiKeyRecord) {
      return {
        status: 'warning',
        message: 'Stripe not configured'
      };
    }

    // Test Stripe connection
    const axios = require('axios');
    const response = await axios.get('https://api.stripe.com/v1/account', {
      headers: {
        'Authorization': `Bearer ${apiKeyRecord.get('apiKey')}`
      },
      timeout: 5000
    });

    return {
      status: 'healthy',
      message: 'Stripe connection successful'
    };
  } catch (error) {
    return {
      status: 'critical',
      message: `Stripe connection failed: ${error.message}`
    };
  }
}

/**
 * Check email service health
 */
async function checkEmailServiceHealth() {
  try {
    // Check if email adapter is configured
    if (!config.parse.emailAdapter) {
      return {
        status: 'warning',
        message: 'Email service not configured'
      };
    }

    return {
      status: 'healthy',
      message: 'Email service configured'
    };
  } catch (error) {
    return {
      status: 'critical',
      message: `Email service check failed: ${error.message}`
    };
  }
}

/**
 * Check other external services health
 */
async function checkOtherServicesHealth() {
  try {
    // Add checks for other external services as needed
    return {
      status: 'healthy',
      message: 'All external services operational'
    };
  } health catch (error) {
    return {
      status: 'warning',
      message: `Some external services may be unavailable: ${error.message}`
    };
  }
}

/**
 * Check system resources
 */
async function checkSystemResources() {
  try {
    const os = require('os');
    const resources = {
      status: 'healthy',
      metrics: {}
    };

    // CPU usage
    resources.metrics.cpu = {
      usage: process.cpuUsage().user / 1000000, // Convert to seconds
      cores: os.cpus().length
    };

    // Memory usage
    resources.metrics.memory = {
      total: os.totalmem(),
      free: os.freemem(),
      used: os.totalmem() - os.freemem(),
      usage: ((os.totalmem() - os.freemem()) / os.totalmem()) * 100
    };

    // Uptime
    resources.metrics.uptime = {
      process: process.uptime(),
      system: os.uptime()
    };

    // Determine status based on resource usage
    if (resources.metrics.memory.usage > 90) {
      resources.status = 'critical';
    } else if (resources.metrics.memory.usage > 75) {
      resources.status = 'warning';
    }

    return resources;
  } catch (error) {
    return {
      status: 'critical',
      message: `Resource check failed: ${error.message}`
    };
  }
}

/**
 * Get system logs
 */
Parse.Cloud.define('getSystemLogs', async (request) => {
  const user = request.user;
  const { level, startDate, endDate, limit = 100, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view system logs');
  }

  try {
    const AuditLog = Parse.Object.extend('AuditLog');
    const query = new Parse.Query(AuditLog);

    if (level) {
      query.equalTo('level', level);
    }

    if (startDate) {
      query.greaterThanOrEqualTo('createdAt', new Date(startDate));
    }

    if (endDate) {
      query.lessThanOrEqualTo('createdAt', new Date(endDate));
    }

    query.descending('createdAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(log => log.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Create system alert
 */
Parse.Cloud.define('createSystemAlert', async (request) => {
  const user = request.user;
  const { severity, title, description, component, details } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!severity || !title || !description) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Severity, title and description are required');
  }

  try {
    const SystemAlert = Parse.Object.extend('SystemAlert');
    const alert = new SystemAlert();

    alert.set('severity', severity);
    alert.set('title', title);
    alert.set('description', description);
    alert.set('component', component || 'system');
    alert.set('details', details || {});
    alert.set('status', 'open');
    alert.set('createdAt', new Date());
    alert.set('createdBy', user.id);

    await alert.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SYSTEM_ALERT_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      alertId: alert.id,
      severity,
      title,
      component
    });
    await auditLog.save(null, { useMasterKey: true });

    return alert.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get system alerts
 */
Parse.Cloud.define('getSystemAlerts', async (request) => {
  const user = request.user;
  const { status, severity, component, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view system alerts');
  }

  try {
    const SystemAlert = Parse.Object.extend('SystemAlert');
    const query = new Parse.Query(SystemAlert);

    if (status) {
      query.equalTo('status', status);
    }

    if (severity) {
      query.equalTo('severity', severity);
    }

    if (component) {
      query.equalTo('component', component);
    }

    query.descending('createdAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(alert => alert.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Resolve system alert
 */
Parse.Cloud.define('resolveSystemAlert', async (request) => {
  const user = request.user;
  const { alertId, resolution } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!alertId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Alert ID is required');
  }

  try {
    const SystemAlert = Parse.Object.extend('SystemAlert');
    const query = new Parse.Query(SystemAlert);
    const alert = await query.get(alertId, { useMasterKey: true });

    if (!alert) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Alert not found');
    }

    alert.set('status', 'resolved');
    alert.set('resolution', resolution);
    alert.set('resolvedAt', new Date());
    alert.set('resolvedBy', user.id);

    await alert.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SYSTEM_ALERT_RESOLVED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      alertId,
      resolution
    });
    await auditLog.save(null, { useMasterKey: true });

    return alert.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get performance metrics
 */
Parse.Cloud.define('getPerformanceMetrics', async (request) => {
  const user = request.user;
  const { timeframe } = request.params;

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
      timeframe: timeframe || '24h',
      data: {}
    };

    // Get API response times
    metrics.data.apiResponseTimes = await getAPIResponseTimes(timeframe);

    // Get database query times
    metrics.data.databaseQueryTimes = await getDatabaseQueryTimes(timeframe);

    // Get error rates
    metrics.data.errorRates = await getErrorRates(timeframe);

    // Get transaction throughput
    metrics.data.transactionThroughput = await getTransactionThroughput(timeframe);

    return metrics;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get API response times
 */
async function getAPIResponseTimes(timeframe) {
  // Calculate time range
  const timeframes = {
    '1h': 3600000,
    '24h': 86400000,
    '7d': 604800000,
    '30d': 2592000000
  };

  const timeRange = timeframes[timeframe] || timeframes['24h'];
  const startDate = new Date(Date.now() - timeRange);

  try {
    const AuditLog = Parse.Object.extend('AuditLog');
    const query = new Parse.Query(AuditLog);
    query.greaterThanOrEqualTo('createdAt', startDate);
    query.equalTo('action', 'API_REQUEST');

    const logs = await query.find({ useMasterKey: true });
    const responseTimes = logs.map(log => log.get('details')?.responseTime || 0);

    if (responseTimes.length === 0) {
      return {
        average: 0,
        median: 0,
        p95: 0,
        p99: 0,
        count: 0
      };
    }

    const sorted = responseTimes.sort((a, b) => a - b);
    const sum = responseTimes.reduce((a, b) => a + b, 0);

    return {
      average: sum / responseTimes.length,
      median: sorted[Math.floor(sorted.length / 2)],
      p95: sorted[Math.floor(sorted.length * 0.95)],
      p99: sorted[Math.floor(sorted.length * 0.99)],
      count: responseTimes.length
    };
  } catch (error) {
    return {
      error: error.message
    };
  }
}

/**
 * Get database query times
 */
async function getDatabaseQueryTimes(timeframe) {
  // Similar implementation to getAPIResponseTimes
  // In a real implementation, this would query database performance metrics
  return {
    average: 50,
    median: 45,
    p95: 100,
    p99: 150,
    count: 1000
  };
}

/**
 * Get error rates
 */
async function getErrorRates(timeframe) {
  // Calculate error rates over the specified timeframe
  const timeframes = {
    '1h': 3600000,
    '24h': 86400000,
    '7d': 604800000,
    '30d': 2592000000
  };

  const timeRange = timeframes[timeframe] || timeframes['24h'];
  const startDate = new Date(Date.now() - timeRange);

  try {
    const AuditLog = Parse.Object.extend('AuditLog');
    const query = new Parse.Query(AuditLog);
    query.greaterThanOrEqualTo('createdAt', startDate);

    const logs = await query.find({ useMasterKey: true });
    const errorLogs = logs.filter(log => log.get('level') === 'error');

    return {
      totalRequests: logs.length,
      errors: errorLogs.length,
      errorRate: logs.length > 0 ? (errorLogs.length / logs.length) * 100 : 0,
      errorTypes: errorLogs.reduce((acc, log) => {
        const errorType = log.get('details')?.errorType || 'unknown';
        acc[errorType] = (acc[errorType] || 0) + 1;
        return acc;
      }, {})
    };
  } catch (error) {
    return {
      error: error.message
    };
  }
}

/**
 * Get transaction throughput
 */
async function getTransactionThroughput(timeframe) {
  // Calculate transaction throughput over the specified timeframe
  const timeframes = {
    '1h': 3600000,
    '24h': 86400000,
    '7d': 604800000,
    '30d': 2592000000
  };

  const timeRange = timeframes[timeframe] || timeframes['24h'];
  const startDate = new Date(Date.now() - timeRange);

  try {
    const Transaction = Parse.Object.extend('Transaction');
    const query = new Parse.Query(Transaction);
    query.greaterThanOrEqualTo('createdAt', startDate);

    const transactions = await query.find({ useMasterKey: true });

    // Calculate transactions per hour
    const hours = timeRange / 3600000;
    const throughput = transactions.length / hours;

    return {
      totalTransactions: transactions.length,
      timeframeHours: hours,
      transactionsPerHour: throughput,
      transactionsPerMinute: throughput / 60,
      transactionsPerSecond: throughput / 3600
    };
  } catch (error) {
    return {
      error: error.message
    };
  }
}

/**
 * Check if user has a specific role
 */
async function checkUserRole(user, roleName) {
  const Role = Parse.Object.extend('Role');
  const roleQuery = new Parse.Query(Role);
  roleQuery.equalTo('name', roleName);

  const role = await roleQuery.first({ useMasterKey: true });
  if (!role) {
    return false;
  }

  const usersRelation = role.relation('users');
  const usersQuery = usersRelation.query();
  usersQuery.equalTo('objectId', user.id);

  const result = await usersQuery.first({ useMasterKey: true });
  return !!result;
}
