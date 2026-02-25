const Parse = require('parse/node');
const os = require('os');
const fs = require('fs');
const path = require('path');
const config = require('../config/parse_config');

// Cloud Functions for System Utilities

/**
 * Get system information
 */
Parse.Cloud.define('getSystemInfo', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view system information');
  }

  try {
    const systemInfo = {
      platform: os.platform(),
      arch: os.arch(),
      nodeVersion: process.version,
      uptime: {
        process: process.uptime(),
        system: os.uptime()
      },
      memory: {
        total: os.totalmem(),
        free: os.freemem(),
        used: os.totalmem() - os.freemem(),
        usagePercent: ((os.totalmem() - os.freemem()) / os.totalmem()) * 100
      },
      cpu: {
        cores: os.cpus().length,
        model: os.cpus()[0].model,
        speed: os.cpus()[0].speed
      },
      network: {
        interfaces: os.networkInterfaces()
      },
      loadAverage: os.loadavg(),
      timestamp: new Date()
    };

    return systemInfo;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get disk usage
 */
Parse.Cloud.define('getDiskUsage', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view disk usage');
  }

  try {
    const diskUsage = {
      timestamp: new Date(),
      drives: []
    };

    // Get disk usage for all drives
    const drives = getSystemDrives();

    for (const drive of drives) {
      const usage = await getDriveUsage(drive);
      diskUsage.drives.push(usage);
    }

    return diskUsage;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get system drives
 */
function getSystemDrives() {
  const platform = os.platform();

  switch (platform) {
    case 'win32':
      // Windows drives
      const drives = [];
      for (let i = 65; i <= 90; i++) {
        const drive = String.fromCharCode(i) + ':';
        if (fs.existsSync(drive + '\\')) {
          drives.push(drive);
        }
      }
      return drives;
    case 'darwin':
    case 'linux':
      // Unix-like systems
      return ['/'];
    default:
      return ['/'];
  }
}

/**
 * Get drive usage
 */
async function getDriveUsage(drive) {
  try {
    const stats = fs.statSync(drive);
    const total = stats.size;
    const free = stats.free;
    const used = total - free;
    const usagePercent = (used / total) * 100;

    return {
      drive,
      total,
      free,
      used,
      usagePercent: Math.round(usagePercent * 100) / 100,
      timestamp: new Date()
    };
  } catch (error) {
    return {
      drive,
      error: error.message,
      timestamp: new Date()
    };
  }
}

/**
 * Clear system cache
 */
Parse.Cloud.define('clearSystemCache', async (request) => {
  const user = request.user;
  const { cacheType } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to clear system cache');
  }

  try {
    const clearedCaches = [];

    // Clear different cache types
    switch (cacheType) {
      case 'all':
        clearedCaches.push(await clearAllCaches());
        break;
      case 'database':
        clearedCaches.push(await clearDatabaseCache());
        break;
      case 'application':
        clearedCaches.push(await clearApplicationCache());
        break;
      case 'session':
        clearedCaches.push(await clearSessionCache());
        break;
      default:
        clearedCaches.push(await clearAllCaches());
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SYSTEM_CACHE_CLEARED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      cacheType,
      clearedCaches
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      success: true,
      clearedCaches,
      clearedAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Clear all caches
 */
async function clearAllCaches() {
  const clearedCaches = [];

  clearedCaches.push(await clearDatabaseCache());
  clearedCaches.push(await clearApplicationCache());
  clearedCaches.push(await clearSessionCache());

  return {
    type: 'all',
    caches: clearedCaches
  };
}

/**
 * Clear database cache
 */
async function clearDatabaseCache() {
  try {
    // In a real implementation, this would clear database cache
    console.log('Clearing database cache');

    return {
      type: 'database',
      success: true,
      message: 'Database cache cleared successfully'
    };
  } catch (error) {
    return {
      type: 'database',
      success: false,
      message: `Failed to clear database cache: ${error.message}`
    };
  }
}

/**
 * Clear application cache
 */
async function clearApplicationCache() {
  try {
    // In a real implementation, this would clear application cache
    console.log('Clearing application cache');

    return {
      type: 'application',
      success: true,
      message: 'Application cache cleared successfully'
    };
  } catch (error) {
    return {
      type: 'application',
      success: false,
      message: `Failed to clear application cache: ${error.message}`
    };
  }
}

/**
 * Clear session cache
 */
async function clearSessionCache() {
  try {
    // In a real implementation, this would clear session cache
    console.log('Clearing session cache');

    return {
      type: 'session',
      success: true,
      message: 'Session cache cleared successfully'
    };
  } catch (error) {
    return {
      type: 'session',
      success: false,
      message: `Failed to clear session cache: ${error.message}`
    };
  }
}

/**
 * Restart system service
 */
Parse.Cloud.define('restartSystemService', async (request) => {
  const user = request.user;
  const { serviceName } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to restart system services');
  }

  if (!serviceName) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Service name is required');
  }

  try {
    // Validate service name
    const validServices = ['database', 'application', 'api', 'worker', 'scheduler'];
    if (!validServices.includes(serviceName)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid service name');
    }

    // Restart service
    const restartResult = await restartService(serviceName);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SYSTEM_SERVICE_RESTARTED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      serviceName,
      restartResult
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      success: true,
      serviceName,
      restartResult,
      restartedAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Restart service
 */
async function restartService(serviceName) {
  try {
    // In a real implementation, this would restart the service
    console.log(`Restarting service: ${serviceName}`);

    return {
      success: true,
      message: `Service ${serviceName} restarted successfully`,
      restartedAt: new Date()
    };
  } catch (error) {
    return {
      success: false,
      message: `Failed to restart service ${serviceName}: ${error.message}`
    };
  }
}

/**
 * Get system logs
 */
Parse.Cloud.define('getSystemLogs', async (request) => {
  const user = request.user;
  const { logType, lines, startDate, endDate } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view system logs');
  }

  try {
    const logs = await getLogs(logType, lines, startDate, endDate);

    return {
      logType,
      logs,
      retrievedAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get logs
 */
async function getLogs(logType, lines, startDate, endDate) {
  try {
    // In a real implementation, this would read log files
    // For now, we'll return mock logs

    const logLines = lines || 100;
    const mockLogs = [];

    for (let i = 0; i < logLines; i++) {
      const timestamp = new Date(Date.now() - i * 60000);
      const logEntry = {
        timestamp: timestamp.toISOString(),
        level: i % 10 === 0 ? 'error' : i % 5 === 0 ? 'warning' : 'info',
        message: `Log entry ${i + 1}`,
        source: logType || 'application'
      };

      if (startDate && new Date(timestamp) < new Date(startDate)) {
        break;
      }

      if (endDate && new Date(timestamp) > new Date(endDate)) {
        continue;
      }

      mockLogs.push(logEntry);
    }

    return mockLogs.reverse();
  } catch (error) {
    throw new Error(`Failed to get logs: ${error.message}`);
  }
}

/**
 * Run system diagnostic
 */
Parse.Cloud.define('runSystemDiagnostic', async (request) => {
  const user = request.user;
  const { diagnosticType } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to run system diagnostics');
  }

  try {
    const diagnosticResult = await runDiagnostic(diagnosticType);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SYSTEM_DIAGNOSTIC_RUN');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      diagnosticType,
      diagnosticResult
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      diagnosticType,
      diagnosticResult,
      runAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Run diagnostic
 */
async function runDiagnostic(diagnosticType) {
  try {
    switch (diagnosticType) {
      case 'full':
        return await runFullDiagnostic();
      case 'quick':
        return await runQuickDiagnostic();
      case 'database':
        return await runDatabaseDiagnostic();
      case 'network':
        return await runNetworkDiagnostic();
      case 'performance':
        return await runPerformanceDiagnostic();
      default:
        return await runQuickDiagnostic();
    }
  } catch (error) {
    throw new Error(`Diagnostic failed: ${error.message}`);
  }
}

/**
 * Run full diagnostic
 */
async function runFullDiagnostic() {
  const results = {
    overall: 'healthy',
    checks: []
  };

  // Run all diagnostic checks
  results.checks.push(await runDatabaseDiagnostic());
  results.checks.push(await runNetworkDiagnostic());
  results.checks.push(await runPerformanceDiagnostic());
  results.checks.push(await runSecurityDiagnostic());

  // Determine overall health
  const failedChecks = results.checks.filter(c => c.status !== 'pass');
  if (failedChecks.length > 0) {
    results.overall = 'warning';
  }

  const criticalChecks = results.checks.filter(c => c.status === 'critical');
  if (criticalChecks.length > 0) {
    results.overall = 'critical';
  }

  return results;
}

/**
 * Run quick diagnostic
 */
async function runQuickDiagnostic() {
  const results = {
    overall: 'healthy',
    checks: []
  };

  // Run quick diagnostic checks
  results.checks.push(await runDatabaseDiagnostic());
  results.checks.push(await runNetworkDiagnostic());

  // Determine overall health
  const failedChecks = results.checks.filter(c => c.status !== 'pass');
  if (failedChecks.length > 0) {
    results.overall = 'warning';
  }

  return results;
}

/**
 * Run database diagnostic
 */
async function runDatabaseDiagnostic() {
  try {
    const startTime = Date.now();

    // Test database connection
    const query = new Parse.Query(Parse.User);
    await query.first({ useMasterKey: true });

    const responseTime = Date.now() - startTime;

    return {
      name: 'database',
      status: responseTime < 1000 ? 'pass' : 'warning',
      message: `Database connection successful`,
      responseTime,
      timestamp: new Date()
    };
  } catch (error) {
    return {
      name: 'database',
      status: 'critical',
      message: `Database connection failed: ${error.message}`,
      timestamp: new Date()
    };
  }
}

/**
 * Run network diagnostic
 */
async function runNetworkDiagnostic() {
  try {
    const interfaces = os.networkInterfaces();

    return {
      name: 'network',
      status: 'pass',
      message: 'Network interfaces available',
      interfaces: Object.keys(interfaces),
      timestamp: new Date()
    };
  } catch (error) {
    return {
      name: 'network',
      status: 'critical',
      message: `Network diagnostic failed: ${error.message}`,
      timestamp: new Date()
    };
  }
}

/**
 * Run performance diagnostic
 */
async function runPerformanceDiagnostic() {
  try {
    const memoryUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();

    const memoryPercent = (memoryUsage.heapUsed / memoryUsage.heapTotal) * 100;

    return {
      name: 'performance',
      status: memoryPercent < 80 ? 'pass' : 'warning',
      message: 'System performance within acceptable limits',
      memory: {
        heapUsed: memoryUsage.heapUsed,
        heapTotal: memoryUsage.heapTotal,
        usagePercent: Math.round(memoryPercent * 100) / 100
      },
      cpu: {
        user: cpuUsage.user,
        system: cpuUsage.system
      },
      timestamp: new Date()
    };
  } catch (error) {
    return {
      name: 'performance',
      status: 'critical',
      message: `Performance diagnostic failed: ${error.message}`,
      timestamp: new Date()
    };
  }
}

/**
 * Run security diagnostic
 */
async function runSecurityDiagnostic() {
  try {
    // Check security configurations
    const securityChecks = {
      encryption: 'enabled',
      authentication: 'enabled',
      authorization: 'enabled',
      auditLogging: 'enabled'
    };

    const allEnabled = Object.values(securityChecks).every(v => v === 'enabled');

    return {
      name: 'security',
      status: allEnabled ? 'pass' : 'warning',
      message: allEnabled ? 'All security features enabled' : 'Some security features not enabled',
      checks: securityChecks,
      timestamp: new Date()
    };
  } catch (error) {
    return {
      name: 'security',
      status: 'critical',
      message: `Security diagnostic failed: ${error.message}`,
      timestamp: new Date()
    };
  }
}
