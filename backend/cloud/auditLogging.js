const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Advanced Audit Logging

/**
 * Create audit log entry
 */
Parse.Cloud.define('createAuditLog', async (request) => {
  const user = request.user;
  const { 
    action, 
    details, 
    category, 
    severity, 
    relatedObjectId,
    relatedObjectType,
    metadata 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!action) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Action is required');
  }

  try {
    // Create audit log record
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();

    auditLog.set('action', action);
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    if (details) {
      auditLog.set('details', details);
    }
    if (category) {
      auditLog.set('category', category);
    }
    if (severity) {
      auditLog.set('severity', severity);
    }
    if (relatedObjectId) {
      auditLog.set('relatedObjectId', relatedObjectId);
    }
    if (relatedObjectType) {
      auditLog.set('relatedObjectType', relatedObjectType);
    }
    if (metadata) {
      auditLog.set('metadata', metadata);
    }
    auditLog.set('createdAt', new Date());
    auditLog.set('ipAddress', request.ip);
    auditLog.set('userAgent', request.headers['user-agent']);

    await auditLog.save(null, { useMasterKey: true });

    return auditLog.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get audit logs with advanced filters
 */
Parse.Cloud.define('getAuditLogs', async (request) => {
  const user = request.user;
  const { 
    action, 
    category, 
    severity, 
    userId, 
    startDate, 
    endDate,
    relatedObjectId,
    relatedObjectType,
    limit = 100, 
    skip = 0 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view audit logs');
  }

  try {
    const AuditLog = Parse.Object.extend('AuditLog');
    const query = new Parse.Query(AuditLog);

    if (action) {
      query.equalTo('action', action);
    }

    if (category) {
      query.equalTo('category', category);
    }

    if (severity) {
      query.equalTo('severity', severity);
    }

    if (userId) {
      query.equalTo('userId', userId);
    }

    if (startDate) {
      query.greaterThanOrEqualTo('createdAt', new Date(startDate));
    }

    if (endDate) {
      query.lessThanOrEqualTo('createdAt', new Date(endDate));
    }

    if (relatedObjectId) {
      query.equalTo('relatedObjectId', relatedObjectId);
    }

    if (relatedObjectType) {
      query.equalTo('relatedObjectType', relatedObjectType);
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
 * Get audit log statistics
 */
Parse.Cloud.define('getAuditLogStats', async (request) => {
  const user = request.user;
  const { startDate, endDate, category } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view audit log statistics');
  }

  try {
    const AuditLog = Parse.Object.extend('AuditLog');
    const query = new Parse.Query(AuditLog);

    if (startDate) {
      query.greaterThanOrEqualTo('createdAt', new Date(startDate));
    }

    if (endDate) {
      query.lessThanOrEqualTo('createdAt', new Date(endDate));
    }

    if (category) {
      query.equalTo('category', category);
    }

    const results = await query.find({ useMasterKey: true });

    // Calculate statistics
    const stats = {
      totalLogs: results.length,
      actions: {},
      categories: {},
      severities: {},
      users: {},
      timeDistribution: {}
    };

    for (const log of results) {
      const action = log.get('action');
      const category = log.get('category') || 'other';
      const severity = log.get('severity') || 'info';
      const userId = log.get('userId');
      const hour = new Date(log.get('createdAt')).getHours();

      stats.actions[action] = (stats.actions[action] || 0) + 1;
      stats.categories[category] = (stats.categories[category] || 0) + 1;
      stats.severities[severity] = (stats.severities[severity] || 0) + 1;
      stats.users[userId] = (stats.users[userId] || 0) + 1;
      stats.timeDistribution[hour] = (stats.timeDistribution[hour] || 0) + 1;
    }

    return {
      ...stats,
      generatedAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Export audit logs
 */
Parse.Cloud.define('exportAuditLogs', async (request) => {
  const user = request.user;
  const { 
    startDate, 
    endDate, 
    format, 
    filters 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to export audit logs');
  }

  if (!format) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Format is required');
  }

  try {
    const AuditLog = Parse.Object.extend('AuditLog');
    const query = new Parse.Query(AuditLog);

    if (startDate) {
      query.greaterThanOrEqualTo('createdAt', new Date(startDate));
    }

    if (endDate) {
      query.lessThanOrEqualTo('createdAt', new Date(endDate));
    }

    if (filters) {
      if (filters.action) {
        query.equalTo('action', filters.action);
      }
      if (filters.category) {
        query.equalTo('category', filters.category);
      }
      if (filters.severity) {
        query.equalTo('severity', filters.severity);
      }
      if (filters.userId) {
        query.equalTo('userId', filters.userId);
      }
    }

    query.descending('createdAt');
    query.limit(10000); // Large limit for export

    const results = await query.find({ useMasterKey: true });

    // Format export data
    let exportData;
    switch (format.toLowerCase()) {
      case 'csv':
        exportData = await formatAuditLogsAsCSV(results);
        break;
      case 'json':
        exportData = await formatAuditLogsAsJSON(results);
        break;
      case 'xml':
        exportData = await formatAuditLogsAsXML(results);
        break;
      default:
        throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid format');
    }

    // Create audit log
    const AuditLogEntry = Parse.Object.extend('AuditLog');
    const auditLogEntry = new AuditLogEntry();
    auditLogEntry.set('action', 'AUDIT_LOGS_EXPORTED');
    auditLogEntry.set('userId', user.id);
    auditLogEntry.set('userEmail', user.getEmail());
    auditLogEntry.set('details', {
      format,
      startDate,
      endDate,
      recordsCount: results.length
    });
    await auditLogEntry.save(null, { useMasterKey: true });

    return {
      format,
      data: exportData,
      recordsCount: results.length,
      exportedAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Format audit logs as CSV
 */
async function formatAuditLogsAsCSV(logs) {
  const headers = ['id', 'action', 'category', 'severity', 'userId', 'userEmail', 'createdAt', 'ipAddress', 'userAgent', 'details'];
  let csv = headers.join(',') + '\n';

  for (const log of logs) {
    const row = [
      log.id,
      log.get('action'),
      log.get('category') || '',
      log.get('severity') || '',
      log.get('userId'),
      log.get('userEmail'),
      log.get('createdAt').toISOString(),
      log.get('ipAddress') || '',
      log.get('userAgent') || '',
      JSON.stringify(log.get('details') || {}).replace(/"/g, '\"')
    ];
    csv += row.join(',') + '\n';
  }

  return csv;
}

/**
 * Format audit logs as JSON
 */
async function formatAuditLogsAsJSON(logs) {
  return JSON.stringify(logs.map(log => ({
    id: log.id,
    action: log.get('action'),
    category: log.get('category'),
    severity: log.get('severity'),
    userId: log.get('userId'),
    userEmail: log.get('userEmail'),
    createdAt: log.get('createdAt').toISOString(),
    ipAddress: log.get('ipAddress'),
    userAgent: log.get('userAgent'),
    details: log.get('details')
  })), null, 2);
}

/**
 * Format audit logs as XML
 */
async function formatAuditLogsAsXML(logs) {
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<auditLogs>\n';

  for (const log of logs) {
    xml += '  <log>\n';
    xml += `    <id>${log.id}</id>\n`;
    xml += `    <action>${log.get('action')}</action>\n`;
    xml += `    <category>${log.get('category') || ''}</category>\n`;
    xml += `    <severity>${log.get('severity') || ''}</severity>\n`;
    xml += `    <userId>${log.get('userId')}</userId>\n`;
    xml += `    <userEmail>${log.get('userEmail')}</userEmail>\n`;
    xml += `    <createdAt>${log.get('createdAt').toISOString()}</createdAt>\n`;
    xml += `    <ipAddress>${log.get('ipAddress') || ''}</ipAddress>\n`;
    xml += `    <userAgent>${log.get('userAgent') || ''}</userAgent>\n`;
    xml += `    <details>${JSON.stringify(log.get('details') || {})}</details>\n`;
    xml += '  </log>\n';
  }

  xml += '</auditLogs>';
  return xml;
}

/**
 * Archive old audit logs
 */
Parse.Cloud.define('archiveAuditLogs', async (request) => {
  const user = request.user;
  const { retentionPeriod } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to archive audit logs');
  }

  try {
    const retentionDays = retentionPeriod || config.audit.retentionPeriod || 90;
    const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

    const AuditLog = Parse.Object.extend('AuditLog');
    const query = new Parse.Query(AuditLog);
    query.lessThan('createdAt', cutoffDate);
    query.limit(10000);

    const logsToArchive = await query.find({ useMasterKey: true });

    // Archive logs
    const archiveData = {
      archivedAt: new Date(),
      retentionPeriod: retentionDays,
      logs: logsToArchive.map(log => log.toJSON())
    };

    // Create archive record
    const AuditLogArchive = Parse.Object.extend('AuditLogArchive');
    const archive = new AuditLogArchive();
    archive.set('archiveData', archiveData);
    archive.set('archivedBy', user.id);
    archive.set('archivedAt', new Date());
    await archive.save(null, { useMasterKey: true });

    // Delete archived logs
    for (const log of logsToArchive) {
      await log.destroy({ useMasterKey: true });
    }

    // Create audit log
    const AuditLogEntry = Parse.Object.extend('AuditLog');
    const auditLogEntry = new AuditLogEntry();
    auditLogEntry.set('action', 'AUDIT_LOGS_ARCHIVED');
    auditLogEntry.set('userId', user.id);
    auditLogEntry.set('userEmail', user.getEmail());
    auditLogEntry.set('details', {
      archiveId: archive.id,
      logsArchived: logsToArchive.length,
      retentionPeriod
    });
    await auditLogEntry.save(null, { useMasterKey: true });

    return {
      archiveId: archive.id,
      logsArchived: logsToArchive.length,
      archivedAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});
