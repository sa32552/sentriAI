const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Advanced Notifications

/**
 * Create notification
 */
Parse.Cloud.define('createNotification', async (request) => {
  const user = request.user;
  const { 
    type, 
    title, 
    message, 
    severity, 
    recipients,
    channels,
    metadata 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create notifications');
  }

  if (!type || !title || !message || !recipients || recipients.length === 0) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Type, title, message and recipients are required');
  }

  try {
    // Validate notification type
    const validTypes = ['alert', 'info', 'warning', 'success', 'error'];
    if (!validTypes.includes(type)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid notification type');
    }

    // Validate severity
    const validSeverities = ['low', 'medium', 'high', 'critical'];
    if (severity && !validSeverities.includes(severity)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid severity');
    }

    // Validate channels
    const validChannels = ['email', 'sms', 'push', 'in_app'];
    if (channels) {
      for (const channel of channels) {
        if (!validChannels.includes(channel)) {
          throw new Parse.Error(Parse.Error.VALIDATION_ERROR, `Invalid channel: ${channel}`);
        }
      }
    }

    // Create notification record
    const Notification = Parse.Object.extend('Notification');
    const notification = new Notification();

    notification.set('type', type);
    notification.set('title', title);
    notification.set('message', message);
    if (severity) {
      notification.set('severity', severity);
    }
    notification.set('recipients', recipients);
    if (channels) {
      notification.set('channels', channels);
    }
    if (metadata) {
      notification.set('metadata', metadata);
    }
    notification.set('status', 'pending');
    notification.set('createdBy', user.id);
    notification.set('createdAt', new Date());

    await notification.save(null, { useMasterKey: true });

    // Send notification through channels
    const sendResults = await sendNotificationThroughChannels(notification, user);

    // Update notification status
    notification.set('status', 'sent');
    notification.set('sentAt', new Date());
    notification.set('sendResults', sendResults);
    await notification.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'NOTIFICATION_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      notificationId: notification.id,
      type,
      title,
      recipientsCount: recipients.length,
      channels,
      sendResults
    });
    await auditLog.save(null, { useMasterKey: true });

    return notification.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Send notification through channels
 */
async function sendNotificationThroughChannels(notification, user) {
  const channels = notification.get('channels') || ['email'];
  const recipients = notification.get('recipients');
  const sendResults = {};

  for (const channel of channels) {
    switch (channel) {
      case 'email':
        sendResults.email = await sendEmailNotification(notification, recipients);
        break;
      case 'sms':
        sendResults.sms = await sendSMSNotification(notification, recipients);
        break;
      case 'push':
        sendResults.push = await sendPushNotification(notification, recipients);
        break;
      case 'in_app':
        sendResults.in_app = await sendInAppNotification(notification, recipients);
        break;
    }
  }

  return sendResults;
}

/**
 * Send email notification
 */
async function sendEmailNotification(notification, recipients) {
  try {
    // In a real implementation, this would send emails using
    // a service like SendGrid, Mailgun, or AWS SES
    console.log(`Sending email notification to ${recipients.length} recipients`);

    return {
      success: true,
      sentCount: recipients.length,
      failedCount: 0
    };
  } catch (error) {
    return {
      success: false,
      sentCount: 0,
      failedCount: recipients.length,
      error: error.message
    };
  }
}

/**
 * Send SMS notification
 */
async function sendSMSNotification(notification, recipients) {
  try {
    // In a real implementation, this would send SMS using
    // a service like Twilio, Nexmo, or AWS SNS
    console.log(`Sending SMS notification to ${recipients.length} recipients`);

    return {
      success: true,
      sentCount: recipients.length,
      failedCount: 0
    };
  } catch (error) {
    return {
      success: false,
      sentCount: 0,
      failedCount: recipients.length,
      error: error.message
    };
  }
}

/**
 * Send push notification
 */
async function sendPushNotification(notification, recipients) {
  try {
    // In a real implementation, this would send push notifications using
    // a service like Firebase Cloud Messaging, Apple Push Notification Service, or OneSignal
    console.log(`Sending push notification to ${recipients.length} recipients`);

    return {
      success: true,
      sentCount: recipients.length,
      failedCount: 0
    };
  } catch (error) {
    return {
      success: false,
      sentCount: 0,
      failedCount: recipients.length,
      error: error.message
    };
  }
}

/**
 * Send in-app notification
 */
async function sendInAppNotification(notification, recipients) {
  try {
    // Create in-app notification records for each recipient
    const InAppNotification = Parse.Object.extend('InAppNotification');
    const notifications = [];

    for (const recipient of recipients) {
      const inAppNotification = new InAppNotification();
      inAppNotification.set('notificationId', notification.id);
      inAppNotification.set('userId', recipient);
      inAppNotification.set('type', notification.get('type'));
      inAppNotification.set('title', notification.get('title'));
      inAppNotification.set('message', notification.get('message'));
      inAppNotification.set('severity', notification.get('severity'));
      inAppNotification.set('isRead', false);
      inAppNotification.set('createdAt', new Date());
      inAppNotification.set('readAt', null);
      notifications.push(inAppNotification);
    }

    await Parse.Object.saveAll(notifications, { useMasterKey: true });

    return {
      success: true,
      sentCount: recipients.length,
      failedCount: 0
    };
  } catch (error) {
    return {
      success: false,
      sentCount: 0,
      failedCount: recipients.length,
      error: error.message
    };
  }
}

/**
 * Get notifications
 */
Parse.Cloud.define('getNotifications', async (request) => {
  const user = request.user;
  const { type, severity, isRead, startDate, endDate, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const InAppNotification = Parse.Object.extend('InAppNotification');
    const query = new Parse.Query(InAppNotification);

    query.equalTo('userId', user.id);

    if (type) {
      query.equalTo('type', type);
    }

    if (severity) {
      query.equalTo('severity', severity);
    }

    if (isRead !== undefined) {
      query.equalTo('isRead', isRead);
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
    return results.map(n => n.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Mark notification as read
 */
Parse.Cloud.define('markNotificationAsRead', async (request) => {
  const user = request.user;
  const { notificationId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!notificationId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Notification ID is required');
  }

  try {
    const InAppNotification = Parse.Object.extend('InAppNotification');
    const query = new Parse.Query(InAppNotification);
    const notification = await query.get(notificationId, { useMasterKey: true });

    if (!notification) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Notification not found');
    }

    // Check if notification belongs to user
    if (notification.get('userId') !== user.id) {
      throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'Notification does not belong to this user');
    }

    notification.set('isRead', true);
    notification.set('readAt', new Date());

    await notification.save(null, { useMasterKey: true });

    return notification.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Mark all notifications as read
 */
Parse.Cloud.define('markAllNotificationsAsRead', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const InAppNotification = Parse.Object.extend('InAppNotification');
    const query = new Parse.Query(InAppNotification);

    query.equalTo('userId', user.id);
    query.equalTo('isRead', false);

    const notifications = await query.find({ useMasterKey: true });

    for (const notification of notifications) {
      notification.set('isRead', true);
      notification.set('readAt', new Date());
    }

    await Parse.Object.saveAll(notifications, { useMasterKey: true });

    return {
      success: true,
      markedAsReadCount: notifications.length
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get notification preferences
 */
Parse.Cloud.define('getNotificationPreferences', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const preferences = user.get('notificationPreferences') || {
      email: true,
      sms: false,
      push: true,
      inApp: true,
      alertTypes: ['critical', 'high', 'medium']
    };

    return preferences;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update notification preferences
 */
Parse.Cloud.define('updateNotificationPreferences', async (request) => {
  const user = request.user;
  const { 
    email, 
    sms, 
    push, 
    inApp, 
    alertTypes 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const currentPreferences = user.get('notificationPreferences') || {};

    // Update preferences
    if (email !== undefined) {
      currentPreferences.email = email;
    }

    if (sms !== undefined) {
      currentPreferences.sms = sms;
    }

    if (push !== undefined) {
      currentPreferences.push = push;
    }

    if (inApp !== undefined) {
      currentPreferences.inApp = inApp;
    }

    if (alertTypes) {
      currentPreferences.alertTypes = alertTypes;
    }

    user.set('notificationPreferences', currentPreferences);
    await user.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'NOTIFICATION_PREFERENCES_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      preferences: currentPreferences
    });
    await auditLog.save(null, { useMasterKey: true });

    return currentPreferences;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Create notification template
 */
Parse.Cloud.define('createNotificationTemplate', async (request) => {
  const user = request.user;
  const { 
    name, 
    type, 
    subject, 
    body, 
    variables,
    isActive 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create notification templates');
  }

  if (!name || !type || !subject || !body) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Name, type, subject and body are required');
  }

  try {
    // Validate notification type
    const validTypes = ['alert', 'info', 'warning', 'success', 'error'];
    if (!validTypes.includes(type)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid notification type');
    }

    // Create notification template record
    const NotificationTemplate = Parse.Object.extend('NotificationTemplate');
    const template = new NotificationTemplate();

    template.set('name', name);
    template.set('type', type);
    template.set('subject', subject);
    template.set('body', body);
    if (variables) {
      template.set('variables', variables);
    }
    template.set('isActive', isActive !== undefined ? isActive : true);
    template.set('createdBy', user.id);
    template.set('createdAt', new Date());

    await template.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'NOTIFICATION_TEMPLATE_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      templateId: template.id,
      name,
      type
    });
    await auditLog.save(null, { useMasterKey: true });

    return template.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get notification templates
 */
Parse.Cloud.define('getNotificationTemplates', async (request) => {
  const user = request.user;
  const { type, isActive, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view notification templates');
  }

  try {
    const NotificationTemplate = Parse.Object.extend('NotificationTemplate');
    const query = new Parse.Query(NotificationTemplate);

    if (type) {
      query.equalTo('type', type);
    }

    if (isActive !== undefined) {
      query.equalTo('isActive', isActive);
    }

    query.descending('createdAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(t => t.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});
