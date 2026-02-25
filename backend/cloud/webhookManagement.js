const Parse = require('parse/node');
const crypto = require('crypto');
const config = require('../config/parse_config');

// Cloud Functions for Webhook Management

/**
 * Create webhook
 */
Parse.Cloud.define('createWebhook', async (request) => {
  const user = request.user;
  const { 
    webhookName, 
    eventType, 
    endpointUrl, 
    secret,
    headers,
    retryPolicy 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create webhooks');
  }

  if (!webhookName || !eventType || !endpointUrl) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Webhook name, event type and endpoint URL are required');
  }

  try {
    // Validate event type
    const validEventTypes = [
      'transaction.created',
      'transaction.updated',
      'transaction.completed',
      'transaction.failed',
      'alert.created',
      'alert.resolved',
      'case.created',
      'case.updated',
      'case.closed',
      'user.created',
      'user.updated',
      'aml.risk_detected',
      'kyc.verification_completed',
      'sanctions.match_found',
      'pep.match_found'
    ];

    if (!validEventTypes.includes(eventType)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid event type');
    }

    // Generate webhook secret if not provided
    const webhookSecret = secret || crypto.randomBytes(32).toString('hex');

    // Create webhook record
    const Webhook = Parse.Object.extend('Webhook');
    const webhook = new Webhook();

    webhook.set('webhookName', webhookName);
    webhook.set('eventType', eventType);
    webhook.set('endpointUrl', endpointUrl);
    webhook.set('secret', webhookSecret);
    if (headers) {
      webhook.set('headers', headers);
    }
    if (retryPolicy) {
      webhook.set('retryPolicy', retryPolicy);
    } else {
      webhook.set('retryPolicy', {
        maxRetries: 3,
        retryDelay: 5000, // 5 seconds
        backoffMultiplier: 2
      });
    }
    webhook.set('isActive', true);
    webhook.set('createdBy', user.id);
    webhook.set('createdAt', new Date());

    await webhook.save(null, { useMasterKey: true });

    // Test webhook endpoint
    const testResult = await testWebhookEndpoint(webhook);

    if (!testResult.success) {
      throw new Parse.Error(Parse.Error.CONNECTION_FAILED, 'Failed to connect to webhook endpoint');
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'WEBHOOK_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      webhookId: webhook.id,
      webhookName,
      eventType,
      endpointUrl
    });
    await auditLog.save(null, { useMasterKey: true });

    return webhook.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Test webhook endpoint
 */
async function testWebhookEndpoint(webhook) {
  try {
    const axios = require('axios');

    // Send test payload
    const testPayload = {
      event: 'webhook.test',
      timestamp: new Date().toISOString(),
      data: {
        message: 'Webhook test'
      }
    };

    const response = await axios.post(webhook.get('endpointUrl'), testPayload, {
      headers: {
        'Content-Type': 'application/json',
        'X-Webhook-Secret': webhook.get('secret'),
        'X-Webhook-ID': webhook.id
      },
      timeout: 10000
    });

    return {
      success: response.status >= 200 && response.status < 300,
      statusCode: response.status
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Get webhooks
 */
Parse.Cloud.define('getWebhooks', async (request) => {
  const user = request.user;
  const { eventType, isActive, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view webhooks');
  }

  try {
    const Webhook = Parse.Object.extend('Webhook');
    const query = new Parse.Query(Webhook);

    if (eventType) {
      query.equalTo('eventType', eventType);
    }

    if (isActive !== undefined) {
      query.equalTo('isActive', isActive);
    }

    query.descending('createdAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(w => ({
      id: w.id,
      webhookName: w.get('webhookName'),
      eventType: w.get('eventType'),
      endpointUrl: w.get('endpointUrl'),
      isActive: w.get('isActive'),
      createdAt: w.get('createdAt')
    }));
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update webhook
 */
Parse.Cloud.define('updateWebhook', async (request) => {
  const user = request.user;
  const { webhookId, webhookName, endpointUrl, headers, retryPolicy, isActive } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update webhooks');
  }

  if (!webhookId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Webhook ID is required');
  }

  try {
    const Webhook = Parse.Object.extend('Webhook');
    const query = new Parse.Query(Webhook);
    const webhook = await query.get(webhookId, { useMasterKey: true });

    if (!webhook) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Webhook not found');
    }

    const oldValues = {
      webhookName: webhook.get('webhookName'),
      endpointUrl: webhook.get('endpointUrl'),
      headers: webhook.get('headers'),
      retryPolicy: webhook.get('retryPolicy'),
      isActive: webhook.get('isActive')
    };

    // Update webhook fields
    if (webhookName) webhook.set('webhookName', webhookName);
    if (endpointUrl) webhook.set('endpointUrl', endpointUrl);
    if (headers) webhook.set('headers', headers);
    if (retryPolicy) webhook.set('retryPolicy', retryPolicy);
    if (isActive !== undefined) webhook.set('isActive', isActive);

    webhook.set('updatedBy', user.id);
    webhook.set('updatedAt', new Date());

    await webhook.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'WEBHOOK_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      webhookId,
      webhookName: webhook.get('webhookName'),
      changes: {
        webhookName: webhookName !== oldValues.webhookName,
        endpointUrl: endpointUrl !== oldValues.endpointUrl,
        headers: headers !== oldValues.headers,
        retryPolicy: retryPolicy !== oldValues.retryPolicy,
        isActive: isActive !== oldValues.isActive
      }
    });
    await auditLog.save(null, { useMasterKey: true });

    return webhook.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Delete webhook
 */
Parse.Cloud.define('deleteWebhook', async (request) => {
  const user = request.user;
  const { webhookId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to delete webhooks');
  }

  if (!webhookId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Webhook ID is required');
  }

  try {
    const Webhook = Parse.Object.extend('Webhook');
    const query = new Parse.Query(Webhook);
    const webhook = await query.get(webhookId, { useMasterKey: true });

    if (!webhook) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Webhook not found');
    }

    await webhook.destroy({ useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'WEBHOOK_DELETED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      webhookId,
      webhookName: webhook.get('webhookName'),
      eventType: webhook.get('eventType')
    });
    await auditLog.save(null, { useMasterKey: true });

    return { success: true };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Trigger webhook
 */
Parse.Cloud.define('triggerWebhook', async (request) => {
  const user = request.user;
  const { eventType, eventData } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!eventType || !eventData) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Event type and event data are required');
  }

  try {
    // Get webhooks for this event type
    const Webhook = Parse.Object.extend('Webhook');
    const query = new Parse.Query(Webhook);
    query.equalTo('eventType', eventType);
    query.equalTo('isActive', true);
    const webhooks = await query.find({ useMasterKey: true });

    // Trigger each webhook
    const triggerResults = [];
    for (const webhook of webhooks) {
      const result = await triggerWebhookEndpoint(webhook, eventType, eventData, user);
      triggerResults.push(result);
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'WEBHOOK_TRIGGERED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      eventType,
      webhooksTriggered: triggerResults.length,
      successfulTriggers: triggerResults.filter(r => r.success).length
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      eventType,
      webhooksTriggered: triggerResults.length,
      successfulTriggers: triggerResults.filter(r => r.success).length,
      results: triggerResults
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Trigger webhook endpoint
 */
async function triggerWebhookEndpoint(webhook, eventType, eventData, user) {
  try {
    const axios = require('axios');

    // Prepare payload
    const payload = {
      event: eventType,
      timestamp: new Date().toISOString(),
      data: eventData
    };

    // Calculate signature
    const signature = crypto
      .createHmac('sha256', webhook.get('secret'))
      .update(JSON.stringify(payload))
      .digest('hex');

    // Prepare headers
    const headers = {
      'Content-Type': 'application/json',
      'X-Webhook-Signature': signature,
      'X-Webhook-ID': webhook.id,
      'X-Webhook-Event': eventType
    };

    // Add custom headers
    if (webhook.get('headers')) {
      Object.assign(headers, webhook.get('headers'));
    }

    // Send webhook with retry logic
    const retryPolicy = webhook.get('retryPolicy');
    let attempts = 0;
    let lastError = null;

    while (attempts <= retryPolicy.maxRetries) {
      try {
        const response = await axios.post(webhook.get('endpointUrl'), payload, {
          headers,
          timeout: 30000
        });

        if (response.status >= 200 && response.status < 300) {
          return {
            webhookId: webhook.id,
            success: true,
            statusCode: response.status,
            attempts: attempts + 1
          };
        }
      } catch (error) {
        lastError = error;

        // Create webhook delivery record
        const WebhookDelivery = Parse.Object.extend('WebhookDelivery');
        const delivery = new WebhookDelivery();
        delivery.set('webhookId', webhook.id);
        delivery.set('eventType', eventType);
        delivery.set('payload', payload);
        delivery.set('success', false);
        delivery.set('error', error.message);
        delivery.set('attempt', attempts + 1);
        delivery.set('triggeredBy', user.id);
        delivery.set('triggeredAt', new Date());
        await delivery.save(null, { useMasterKey: true });

        // Wait before retry
        if (attempts < retryPolicy.maxRetries) {
          const delay = retryPolicy.retryDelay * Math.pow(retryPolicy.backoffMultiplier, attempts);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }

      attempts++;
    }

    // All retries failed
    return {
      webhookId: webhook.id,
      success: false,
      error: lastError?.message,
      attempts: attempts
    };
  } catch (error) {
    return {
      webhookId: webhook.id,
      success: false,
      error: error.message,
      attempts: 0
    };
  }
}

/**
 * Get webhook delivery history
 */
Parse.Cloud.define('getWebhookDeliveryHistory', async (request) => {
  const user = request.user;
  const { webhookId, eventType, startDate, endDate, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view webhook delivery history');
  }

  try {
    const WebhookDelivery = Parse.Object.extend('WebhookDelivery');
    const query = new Parse.Query(WebhookDelivery);

    if (webhookId) {
      query.equalTo('webhookId', webhookId);
    }

    if (eventType) {
      query.equalTo('eventType', eventType);
    }

    if (startDate) {
      query.greaterThanOrEqualTo('triggeredAt', new Date(startDate));
    }

    if (endDate) {
      query.lessThanOrEqualTo('triggeredAt', new Date(endDate));
    }

    query.descending('triggeredAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(d => d.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});
