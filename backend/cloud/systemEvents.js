const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for System Events Management

/**
 * Create system event
 */
Parse.Cloud.define('createSystemEvent', async (request) => {
  const user = request.user;
  const { 
    eventType, 
    eventCategory, 
    severity, 
    title, 
    description,
    source,
    metadata 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create system events');
  }

  if (!eventType || !eventCategory || !title) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Event type, category and title are required');
  }

  try {
    // Validate event type
    const validEventTypes = ['system', 'security', 'performance', 'availability', 'data', 'integration', 'user'];
    if (!validEventTypes.includes(eventType)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid event type');
    }

    // Validate event category
    const validCategories = ['info', 'warning', 'error', 'critical'];
    if (!validCategories.includes(eventCategory)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid event category');
    }

    // Validate severity
    const validSeverities = ['low', 'medium', 'high', 'critical'];
    if (severity && !validSeverities.includes(severity)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid severity');
    }

    // Create system event record
    const SystemEvent = Parse.Object.extend('SystemEvent');
    const event = new SystemEvent();

    event.set('eventType', eventType);
    event.set('eventCategory', eventCategory);
    event.set('title', title);
    if (description) {
      event.set('description', description);
    }
    if (severity) {
      event.set('severity', severity);
    }
    if (source) {
      event.set('source', source);
    }
    if (metadata) {
      event.set('metadata', metadata);
    }
    event.set('createdBy', user.id);
    event.set('createdAt', new Date());

    await event.save(null, { useMasterKey: true });

    // Trigger alerts based on event severity
    if (severity === 'high' || severity === 'critical') {
      await triggerEventAlert(event, user);
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SYSTEM_EVENT_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      eventId: event.id,
      eventType,
      eventCategory,
      severity,
      title
    });
    await auditLog.save(null, { useMasterKey: true });

    return event.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Trigger event alert
 */
async function triggerEventAlert(event, user) {
  try {
    const severity = event.get('severity');
    const eventType = event.get('eventType');

    // Get alert recipients based on severity
    const recipients = await getEventAlertRecipients(severity, eventType);

    if (recipients.length === 0) {
      return;
    }

    // Create alert
    const Alert = Parse.Object.extend('Alert');
    const alert = new Alert();

    alert.set('type', 'system_event');
    alert.set('severity', severity);
    alert.set('title', event.get('title'));
    alert.set('description', event.get('description') || '');
    alert.set('recipients', recipients);
    alert.set('channels', ['email', 'push', 'in_app']);
    alert.set('metadata', {
      eventId: event.id,
      eventType: eventType,
      eventCategory: event.get('eventCategory'),
      source: event.get('source'),
      details: event.get('metadata')
    });
    alert.set('status', 'pending');
    alert.set('createdBy', user.id);
    alert.set('createdAt', new Date());

    await alert.save(null, { useMasterKey: true });

    // Send alert through channels
    const sendResults = await sendAlertThroughChannels(alert);

    // Update alert status
    alert.set('status', 'sent');
    alert.set('sentAt', new Date());
    alert.set('sendResults', sendResults);
    await alert.save(null, { useMasterKey: true });

  } catch (error) {
    console.error('Error triggering event alert:', error);
  }
}

/**
 * Get event alert recipients
 */
async function getEventAlertRecipients(severity, eventType) {
  try {
    const recipients = [];

    switch (severity) {
      case 'critical':
        // Get all admins and super admins
        const adminQuery = new Parse.Query(Parse.User);
        adminQuery.equalTo('role', 'admin');
        const admins = await adminQuery.find({ useMasterKey: true });
        recipients.push(...admins.map(u => u.id));
        break;
      case 'high':
        // Get admins and analysts
        const analystQuery = new Parse.Query(Parse.User);
        analystQuery.containedIn('role', ['admin', 'analyst']);
        const analysts = await analystQuery.find({ useMasterKey: true });
        recipients.push(...analysts.map(u => u.id));
        break;
      case 'medium':
        // Get analysts
        const mediumAnalystQuery = new Parse.Query(Parse.User);
        mediumAnalystQuery.equalTo('role', 'analyst');
        const mediumAnalysts = await mediumAnalystQuery.find({ useMasterKey: true });
        recipients.push(...mediumAnalysts.map(u => u.id));
        break;
      case 'low':
        // Get limited set of users based on notification preferences
        const lowQuery = new Parse.Query(Parse.User);
        lowQuery.equalTo('role', 'analyst');
        lowQuery.equalTo('notificationPreferences.systemAlerts', true);
        const lowAnalysts = await lowQuery.find({ useMasterKey: true });
        recipients.push(...lowAnalysts.slice(0, 5).map(u => u.id));
        break;
    }

    return recipients;
  } catch (error) {
    console.error('Error getting event alert recipients:', error);
    return [];
  }
}

/**
 * Get system events
 */
Parse.Cloud.define('getSystemEvents', async (request) => {
  const user = request.user;
  const { eventType, eventCategory, severity, startDate, endDate, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view system events');
  }

  try {
    const SystemEvent = Parse.Object.extend('SystemEvent');
    const query = new Parse.Query(SystemEvent);

    if (eventType) {
      query.equalTo('eventType', eventType);
    }

    if (eventCategory) {
      query.equalTo('eventCategory', eventCategory);
    }

    if (severity) {
      query.equalTo('severity', severity);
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
    return results.map(e => e.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get system event statistics
 */
Parse.Cloud.define('getSystemEventStats', async (request) => {
  const user = request.user;
  const { startDate, endDate, eventType } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view system event statistics');
  }

  try {
    const SystemEvent = Parse.Object.extend('SystemEvent');
    const query = new Parse.Query(SystemEvent);

    if (startDate) {
      query.greaterThanOrEqualTo('createdAt', new Date(startDate));
    }

    if (endDate) {
      query.lessThanOrEqualTo('createdAt', new Date(endDate));
    }

    if (eventType) {
      query.equalTo('eventType', eventType);
    }

    const events = await query.find({ useMasterKey: true });

    // Calculate statistics
    const stats = {
      totalEvents: events.length,
      byType: {},
      byCategory: {},
      bySeverity: {},
      bySource: {},
      timeDistribution: {}
    };

    for (const event of events) {
      const type = event.get('eventType');
      const category = event.get('eventCategory');
      const severity = event.get('severity');
      const source = event.get('source');
      const hour = new Date(event.get('createdAt')).getHours();

      stats.byType[type] = (stats.byType[type] || 0) + 1;
      stats.byCategory[category] = (stats.byCategory[category] || 0) + 1;
      stats.bySeverity[severity] = (stats.bySeverity[severity] || 0) + 1;
      stats.bySource[source] = (stats.bySource[source] || 0) + 1;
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
 * Export system events
 */
Parse.Cloud.define('exportSystemEvents', async (request) => {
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
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to export system events');
  }

  if (!format) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Format is required');
  }

  try {
    const SystemEvent = Parse.Object.extend('SystemEvent');
    const query = new Parse.Query(SystemEvent);

    if (startDate) {
      query.greaterThanOrEqualTo('createdAt', new Date(startDate));
    }

    if (endDate) {
      query.lessThanOrEqualTo('createdAt', new Date(endDate));
    }

    if (filters) {
      if (filters.eventType) {
        query.equalTo('eventType', filters.eventType);
      }
      if (filters.eventCategory) {
        query.equalTo('eventCategory', filters.eventCategory);
      }
      if (filters.severity) {
        query.equalTo('severity', filters.severity);
      }
    }

    query.descending('createdAt');
    query.limit(10000); // Large limit for export

    const results = await query.find({ useMasterKey: true });

    // Format export data
    let exportData;
    switch (format.toLowerCase()) {
      case 'csv':
        exportData = await formatSystemEventsAsCSV(results);
        break;
      case 'json':
        exportData = await formatSystemEventsAsJSON(results);
        break;
      case 'xml':
        exportData = await formatSystemEventsAsXML(results);
        break;
      default:
        throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid format');
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SYSTEM_EVENTS_EXPORTED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      format,
      startDate,
      endDate,
      recordsCount: results.length
    });
    await auditLog.save(null, { useMasterKey: true });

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
 * Format system events as CSV
 */
async function formatSystemEventsAsCSV(events) {
  const headers = ['id', 'eventType', 'eventCategory', 'severity', 'title', 'description', 'source', 'createdAt', 'createdBy'];
  let csv = headers.join(',') + '\n';

  for (const event of events) {
    const row = [
      event.id,
      event.get('eventType'),
      event.get('eventCategory'),
      event.get('severity'),
      event.get('title'),
      event.get('description') || '',
      event.get('source') || '',
      event.get('createdAt').toISOString(),
      event.get('createdBy')
    ];
    csv += row.join(',') + '\n';
  }

  return csv;
}

/**
 * Format system events as JSON
 */
async function formatSystemEventsAsJSON(events) {
  return JSON.stringify(events.map(event => ({
    id: event.id,
    eventType: event.get('eventType'),
    eventCategory: event.get('eventCategory'),
    severity: event.get('severity'),
    title: event.get('title'),
    description: event.get('description'),
    source: event.get('source'),
    createdAt: event.get('createdAt').toISOString(),
    createdBy: event.get('createdBy'),
    metadata: event.get('metadata')
  })), null, 2);
}

/**
 * Format system events as XML
 */
async function formatSystemEventsAsXML(events) {
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<systemEvents>\n';

  for (const event of events) {
    xml += '  <event>\n';
    xml += `    <id>${event.id}</id>\n`;
    xml += `    <eventType>${event.get('eventType')}</eventType>\n`;
    xml += `    <eventCategory>${event.get('eventCategory')}</eventCategory>\n`;
    xml += `    <severity>${event.get('severity')}</severity>\n`;
    xml += `    <title>${event.get('title')}</title>\n`;
    xml += `    <description>${event.get('description') || ''}</description>\n`;
    xml += `    <source>${event.get('source') || ''}</source>\n`;
    xml += `    <createdAt>${event.get('createdAt').toISOString()}</createdAt>\n`;
    xml += `    <createdBy>${event.get('createdBy')}</createdBy>\n`;
    xml += '  </event>\n';
  }

  xml += '</systemEvents>';
  return xml;
}

/**
 * Archive old system events
 */
Parse.Cloud.define('archiveSystemEvents', async (request) => {
  const user = request.user;
  const { retentionPeriod } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to archive system events');
  }

  try {
    const retentionDays = retentionPeriod || config.events.retentionPeriod || 90;
    const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

    const SystemEvent = Parse.Object.extend('SystemEvent');
    const query = new Parse.Query(SystemEvent);
    query.lessThan('createdAt', cutoffDate);
    query.limit(10000);

    const eventsToArchive = await query.find({ useMasterKey: true });

    // Archive events
    const archiveData = {
      archivedAt: new Date(),
      retentionPeriod: retentionDays,
      events: eventsToArchive.map(event => event.toJSON())
    };

    // Create archive record
    const SystemEventArchive = Parse.Object.extend('SystemEventArchive');
    const archive = new SystemEventArchive();
    archive.set('archiveData', archiveData);
    archive.set('archivedBy', user.id);
    archive.set('archivedAt', new Date());
    await archive.save(null, { useMasterKey: true });

    // Delete archived events
    for (const event of eventsToArchive) {
      await event.destroy({ useMasterKey: true });
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SYSTEM_EVENTS_ARCHIVED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      eventsArchived: eventsToArchive.length,
      retentionPeriod: retentionDays
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      success: true,
      eventsArchived: eventsToArchive.length,
      archivedAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});
