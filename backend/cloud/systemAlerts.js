const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for System Alerts Management

/**
 * Create system alert
 */
Parse.Cloud.define('createSystemAlert', async (request) => {
  const user = request.user;
  const { 
    type, 
    severity, 
    title, 
    description, 
    component,
    details 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create system alerts');
  }

  if (!type || !severity || !title) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Type, severity and title are required');
  }

  try {
    // Validate alert type
    const validTypes = ['performance', 'security', 'availability', 'capacity', 'error', 'warning'];
    if (!validTypes.includes(type)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid alert type');
    }

    // Validate severity
    const validSeverities = ['low', 'medium', 'high', 'critical'];
    if (!validSeverities.includes(severity)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid severity');
    }

    // Create system alert record
    const SystemAlert = Parse.Object.extend('SystemAlert');
    const alert = new SystemAlert();

    alert.set('type', type);
    alert.set('severity', severity);
    alert.set('title', title);
    alert.set('description', description || '');
    if (component) {
      alert.set('component', component);
    }
    if (details) {
      alert.set('details', details);
    }
    alert.set('status', 'open');
    alert.set('createdBy', user.id);
    alert.set('createdAt', new Date());

    await alert.save(null, { useMasterKey: true });

    // Send notifications based on severity
    await sendAlertNotifications(alert, user);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SYSTEM_ALERT_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      alertId: alert.id,
      type,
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
 * Send alert notifications
 */
async function sendAlertNotifications(alert, user) {
  try {
    const severity = alert.get('severity');
    const recipients = await getAlertRecipients(severity);

    if (recipients.length === 0) {
      return;
    }

    // Create notification
    const Notification = Parse.Object.extend('Notification');
    const notification = new Notification();

    notification.set('type', 'alert');
    notification.set('title', alert.get('title'));
    notification.set('message', alert.get('description'));
    notification.set('severity', severity);
    notification.set('recipients', recipients);
    notification.set('channels', ['email', 'push', 'in_app']);
    notification.set('metadata', {
      alertId: alert.id,
      alertType: alert.get('type'),
      component: alert.get('component'),
      details: alert.get('details')
    });
    notification.set('status', 'pending');
    notification.set('createdBy', user.id);
    notification.set('createdAt', new Date());

    await notification.save(null, { useMasterKey: true });

    // Send notification through channels
    const sendResults = await sendNotificationThroughChannels(notification);

    // Update notification status
    notification.set('status', 'sent');
    notification.set('sentAt', new Date());
    notification.set('sendResults', sendResults);
    await notification.save(null, { useMasterKey: true });

  } catch (error) {
    console.error('Error sending alert notifications:', error);
  }
}

/**
 * Get alert recipients based on severity
 */
async function getAlertRecipients(severity) {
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
        lowQuery.equalTo('notificationPreferences.emailAlerts', true);
        const lowAnalysts = await lowQuery.find({ useMasterKey: true });
        recipients.push(...lowAnalysts.slice(0, 5).map(u => u.id));
        break;
    }

    return recipients;
  } catch (error) {
    console.error('Error getting alert recipients:', error);
    return [];
  }
}

/**
 * Get system alerts
 */
Parse.Cloud.define('getSystemAlerts', async (request) => {
  const user = request.user;
  const { type, severity, status, component, limit = 50, skip = 0 } = request.params;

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

    if (type) {
      query.equalTo('type', type);
    }

    if (severity) {
      query.equalTo('severity', severity);
    }

    if (status) {
      query.equalTo('status', status);
    }

    if (component) {
      query.equalTo('component', component);
    }

    query.descending('createdAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(a => a.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Resolve system alert
 */
Parse.Cloud.define('resolveSystemAlert', async (request) => {
  const user = request.user;
  const { alertId, resolution, notes } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to resolve system alerts');
  }

  if (!alertId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Alert ID is required');
  }

  try {
    const SystemAlert = Parse.Object.extend('SystemAlert');
    const query = new Parse.Query(SystemAlert);
    const alert = await query.get(alertId, { useMasterKey: true });

    if (!alert) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'System alert not found');
    }

    alert.set('status', 'resolved');
    alert.set('resolution', resolution);
    if (notes) {
      alert.set('notes', notes);
    }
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
      resolution,
      notes
    });
    await auditLog.save(null, { useMasterKey: true });

    return alert.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Auto-resolve old alerts
 */
Parse.Cloud.define('autoResolveOldAlerts', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to auto-resolve alerts');
  }

  try {
    const SystemAlert = Parse.Object.extend('SystemAlert');
    const query = new Parse.Query(SystemAlert);

    query.equalTo('status', 'open');
    query.lessThan('createdAt', new Date(Date.now() - 24 * 60 * 60 * 1000)); // Older than 24 hours
    query.limit(100);

    const alerts = await query.find({ useMasterKey: true });

    for (const alert of alerts) {
      alert.set('status', 'auto_resolved');
      alert.set('resolution', 'Auto-resolved after timeout');
      alert.set('resolvedAt', new Date());
      alert.set('resolvedBy', 'system');
      await alert.save(null, { useMasterKey: true });
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SYSTEM_ALERTS_AUTO_RESOLVED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      alertsAutoResolved: alerts.length
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      success: true,
      alertsAutoResolved: alerts.length
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get system alert statistics
 */
Parse.Cloud.define('getSystemAlertStats', async (request) => {
  const user = request.user;
  const { startDate, endDate, type } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view system alert statistics');
  }

  try {
    const SystemAlert = Parse.Object.extend('SystemAlert');
    const query = new Parse.Query(SystemAlert);

    if (startDate) {
      query.greaterThanOrEqualTo('createdAt', new Date(startDate));
    }

    if (endDate) {
      query.lessThanOrEqualTo('createdAt', new Date(endDate));
    }

    if (type) {
      query.equalTo('type', type);
    }

    const alerts = await query.find({ useMasterKey: true });

    // Calculate statistics
    const stats = {
      totalAlerts: alerts.length,
      byStatus: {},
      bySeverity: {},
      byType: {},
      byComponent: {},
      averageResolutionTime: 0
    };

    let totalResolutionTime = 0;
    let resolvedCount = 0;

    for (const alert of alerts) {
      const status = alert.get('status');
      const severity = alert.get('severity');
      const type = alert.get('type');
      const component = alert.get('component');

      stats.byStatus[status] = (stats.byStatus[status] || 0) + 1;
      stats.bySeverity[severity] = (stats.bySeverity[severity] || 0) + 1;
      stats.byType[type] = (stats.byType[type] || 0) + 1;
      stats.byComponent[component] = (stats.byComponent[component] || 0) + 1;

      if (status === 'resolved' || status === 'auto_resolved') {
        const createdAt = new Date(alert.get('createdAt'));
        const resolvedAt = new Date(alert.get('resolvedAt'));
        const resolutionTime = (resolvedAt - createdAt) / (1000 * 60 * 60); // in hours
        totalResolutionTime += resolutionTime;
        resolvedCount++;
      }
    }

    if (resolvedCount > 0) {
      stats.averageResolutionTime = totalResolutionTime / resolvedCount;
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
 * Configure alert escalation rules
 */
Parse.Cloud.define('configureAlertEscalation', async (request) => {
  const user = request.user;
  const { 
    severity, 
    escalateTo, 
    timeToEscalate, 
    autoEscalate 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to configure alert escalation');
  }

  if (!severity || !escalateTo || !timeToEscalate) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Severity, escalate to and time to escalate are required');
  }

  try {
    // Validate severity
    const validSeverities = ['low', 'medium', 'high', 'critical'];
    if (!validSeverities.includes(severity)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid severity');
    }

    // Get or create escalation rules
    const AlertEscalationRule = Parse.Object.extend('AlertEscalationRule');
    const query = new Parse.Query(AlertEscalationRule);
    query.equalTo('severity', severity);
    const existingRule = await query.first({ useMasterKey: true });

    let rule;
    if (existingRule) {
      rule = existingRule;
    } else {
      rule = new AlertEscalationRule();
      rule.set('severity', severity);
    }

    rule.set('escalateTo', escalateTo);
    rule.set('timeToEscalate', timeToEscalate);
    rule.set('autoEscalate', autoEscalate || false);
    rule.set('updatedBy', user.id);
    rule.set('updatedAt', new Date());

    await rule.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'ALERT_ESCALATION_CONFIGURED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      ruleId: rule.id,
      severity,
      escalateTo,
      timeToEscalate,
      autoEscalate
    });
    await auditLog.save(null, { useMasterKey: true });

    return rule.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});
