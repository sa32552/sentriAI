const Parse = require('parse/node');
const axios = require('axios');
const config = require('../config/parse_config');

// Cloud Functions for External Integrations Management

/**
 * Register external integration
 */
Parse.Cloud.define('registerExternalIntegration', async (request) => {
  const user = request.user;
  const { 
    integrationName, 
    integrationType, 
    apiKey, 
    apiSecret,
    apiEndpoint,
    configuration,
    webhookUrl 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to register external integrations');
  }

  if (!integrationName || !integrationType || !apiKey) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Integration name, type and API key are required');
  }

  try {
    // Validate integration type
    const validTypes = ['payment_gateway', 'banking_api', 'kyc_provider', 'aml_provider', 'sanctions_provider', 'pep_provider', 'data_provider', 'notification_service'];
    if (!validTypes.includes(integrationType)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid integration type');
    }

    // Create integration record
    const ExternalIntegration = Parse.Object.extend('ExternalIntegration');
    const integration = new ExternalIntegration();

    integration.set('integrationName', integrationName);
    integration.set('integrationType', integrationType);
    integration.set('apiKey', apiKey);
    if (apiSecret) {
      integration.set('apiSecret', apiSecret);
    }
    if (apiEndpoint) {
      integration.set('apiEndpoint', apiEndpoint);
    }
    if (configuration) {
      integration.set('configuration', configuration);
    }
    if (webhookUrl) {
      integration.set('webhookUrl', webhookUrl);
    }
    integration.set('isActive', true);
    integration.set('registeredBy', user.id);
    integration.set('registeredAt', new Date());

    await integration.save(null, { useMasterKey: true });

    // Test integration connection
    const testResult = await testExternalIntegration(integration);

    if (!testResult.success) {
      throw new Parse.Error(Parse.Error.CONNECTION_FAILED, 'Failed to connect to external integration');
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'EXTERNAL_INTEGRATION_REGISTERED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      integrationId: integration.id,
      integrationName,
      integrationType
    });
    await auditLog.save(null, { useMasterKey: true });

    return integration.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Test external integration
 */
async function testExternalIntegration(integration) {
  const integrationType = integration.get('integrationType');
  const apiKey = integration.get('apiKey');
  const apiEndpoint = integration.get('apiEndpoint');

  try {
    // Test connection based on integration type
    switch (integrationType) {
      case 'payment_gateway':
        return await testPaymentGateway(apiKey, apiEndpoint);
      case 'banking_api':
        return await testBankingAPI(apiKey, apiEndpoint);
      case 'kyc_provider':
        return await testKYCProvider(apiKey, apiEndpoint);
      case 'aml_provider':
        return await testAMLProvider(apiKey, apiEndpoint);
      case 'sanctions_provider':
        return await testSanctionsProvider(apiKey, apiEndpoint);
      case 'pep_provider':
        return await testPEPProvider(apiKey, apiEndpoint);
      case 'data_provider':
        return await testDataProvider(apiKey, apiEndpoint);
      case 'notification_service':
        return await testNotificationService(apiKey, apiEndpoint);
      default:
        return {
          success: false,
          message: 'Unknown integration type'
        };
    }
  } catch (error) {
    return {
      success: false,
      message: error.message
    };
  }
}

/**
 * Test payment gateway
 */
async function testPaymentGateway(apiKey, apiEndpoint) {
  try {
    // In a real implementation, this would call the payment gateway API
    console.log(`Testing payment gateway: ${apiEndpoint}`);

    return {
      success: true,
      message: 'Payment gateway connection successful'
    };
  } catch (error) {
    return {
      success: false,
      message: `Payment gateway connection failed: ${error.message}`
    };
  }
}

/**
 * Test banking API
 */
async function testBankingAPI(apiKey, apiEndpoint) {
  try {
    // In a real implementation, this would call the banking API
    console.log(`Testing banking API: ${apiEndpoint}`);

    return {
      success: true,
      message: 'Banking API connection successful'
    };
  } catch (error) {
    return {
      success: false,
      message: `Banking API connection failed: ${error.message}`
    };
  }
}

/**
 * Test KYC provider
 */
async function testKYCProvider(apiKey, apiEndpoint) {
  try {
    // In a real implementation, this would call the KYC provider API
    console.log(`Testing KYC provider: ${apiEndpoint}`);

    return {
      success: true,
      message: 'KYC provider connection successful'
    };
  } catch (error) {
    return {
      success: false,
      message: `KYC provider connection failed: ${error.message}`
    };
  }
}

/**
 * Test AML provider
 */
async function testAMLProvider(apiKey, apiEndpoint) {
  try {
    // In a real implementation, this would call the AML provider API
    console.log(`Testing AML provider: ${apiEndpoint}`);

    return {
      success: true,
      message: 'AML provider connection successful'
    };
  } catch (error) {
    return {
      success: false,
      message: `AML provider connection failed: ${error.message}`
    };
  }
}

/**
 * Test sanctions provider
 */
async function testSanctionsProvider(apiKey, apiEndpoint) {
  try {
    // In a real implementation, this would call the sanctions provider API
    console.log(`Testing sanctions provider: ${apiEndpoint}`);

    return {
      success: true,
      message: 'Sanctions provider connection successful'
    };
  } catch (error) {
    return {
      success: false,
      message: `Sanctions provider connection failed: ${error.message}`
    };
  }
}

/**
 * Test PEP provider
 */
async function testPEPProvider(apiKey, apiEndpoint) {
  try {
    // In a real implementation, this would call the PEP provider API
    console.log(`Testing PEP provider: ${apiEndpoint}`);

    return {
      success: true,
      message: 'PEP provider connection successful'
    };
  } catch (error) {
    return {
      success: false,
      message: `PEP provider connection failed: ${error.message}`
    };
  }
}

/**
 * Test data provider
 */
async function testDataProvider(apiKey, apiEndpoint) {
  try {
    // In a real implementation, this would call the data provider API
    console.log(`Testing data provider: ${apiEndpoint}`);

    return {
      success: true,
      message: 'Data provider connection successful'
    };
  } catch (error) {
    return {
      success: false,
      message: `Data provider connection failed: ${error.message}`
    };
  }
}

/**
 * Test notification service
 */
async function testNotificationService(apiKey, apiEndpoint) {
  try {
    // In a real implementation, this would call the notification service API
    console.log(`Testing notification service: ${apiEndpoint}`);

    return {
      success: true,
      message: 'Notification service connection successful'
    };
  } catch (error) {
    return {
      success: false,
      message: `Notification service connection failed: ${error.message}`
    };
  }
}

/**
 * Get external integrations
 */
Parse.Cloud.define('getExternalIntegrations', async (request) => {
  const user = request.user;
  const { integrationType, isActive, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view external integrations');
  }

  try {
    const ExternalIntegration = Parse.Object.extend('ExternalIntegration');
    const query = new Parse.Query(ExternalIntegration);

    if (integrationType) {
      query.equalTo('integrationType', integrationType);
    }

    if (isActive !== undefined) {
      query.equalTo('isActive', isActive);
    }

    query.descending('registeredAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(i => ({
      id: i.id,
      integrationName: i.get('integrationName'),
      integrationType: i.get('integrationType'),
      isActive: i.get('isActive'),
      registeredAt: i.get('registeredAt'),
      configuration: i.get('configuration')
    }));
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update external integration
 */
Parse.Cloud.define('updateExternalIntegration', async (request) => {
  const user = request.user;
  const { integrationId, configuration, webhookUrl, isActive } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update external integrations');
  }

  if (!integrationId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Integration ID is required');
  }

  try {
    const ExternalIntegration = Parse.Object.extend('ExternalIntegration');
    const query = new Parse.Query(ExternalIntegration);
    const integration = await query.get(integrationId, { useMasterKey: true });

    if (!integration) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'External integration not found');
    }

    const oldValues = {
      configuration: integration.get('configuration'),
      webhookUrl: integration.get('webhookUrl'),
      isActive: integration.get('isActive')
    };

    // Update integration fields
    if (configuration) integration.set('configuration', configuration);
    if (webhookUrl) integration.set('webhookUrl', webhookUrl);
    if (isActive !== undefined) integration.set('isActive', isActive);

    integration.set('updatedBy', user.id);
    integration.set('updatedAt', new Date());

    await integration.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'EXTERNAL_INTEGRATION_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      integrationId,
      integrationName: integration.get('integrationName'),
      changes: {
        configuration: configuration !== oldValues.configuration,
        webhookUrl: webhookUrl !== oldValues.webhookUrl,
        isActive: isActive !== oldValues.isActive
      }
    });
    await auditLog.save(null, { useMasterKey: true });

    return integration.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Process webhook from external integration
 */
Parse.Cloud.define('processWebhook', async (request) => {
  const user = request.user;
  const { integrationId, eventType, eventData } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!integrationId || !eventType || !eventData) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Integration ID, event type and event data are required');
  }

  try {
    // Get integration
    const ExternalIntegration = Parse.Object.extend('ExternalIntegration');
    const query = new Parse.Query(ExternalIntegration);
    const integration = await query.get(integrationId, { useMasterKey: true });

    if (!integration) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'External integration not found');
    }

    // Process webhook based on event type
    const processResult = await processWebhookEvent(integration, eventType, eventData);

    // Create webhook record
    const Webhook = Parse.Object.extend('Webhook');
    const webhook = new Webhook();
    webhook.set('integrationId', integrationId);
    webhook.set('integrationName', integration.get('integrationName'));
    webhook.set('eventType', eventType);
    webhook.set('eventData', eventData);
    webhook.set('processResult', processResult);
    webhook.set('processedAt', new Date());
    await webhook.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'WEBHOOK_PROCESSED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      integrationId,
      integrationName: integration.get('integrationName'),
      eventType,
      processResult
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      success: true,
      message: 'Webhook processed successfully',
      processResult
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Process webhook event
 */
async function processWebhookEvent(integration, eventType, eventData) {
  const integrationType = integration.get('integrationType');

  try {
    // Process event based on integration type
    switch (integrationType) {
      case 'payment_gateway':
        return await processPaymentGatewayEvent(eventType, eventData);
      case 'banking_api':
        return await processBankingAPIEvent(eventType, eventData);
      case 'kyc_provider':
        return await processKYCProviderEvent(eventType, eventData);
      case 'aml_provider':
        return await processAMLProviderEvent(eventType, eventData);
      case 'sanctions_provider':
        return await processSanctionsProviderEvent(eventType, eventData);
      case 'pep_provider':
        return await processPEPProviderEvent(eventType, eventData);
      case 'data_provider':
        return await processDataProviderEvent(eventType, eventData);
      case 'notification_service':
        return await processNotificationServiceEvent(eventType, eventData);
      default:
        return {
          success: false,
          message: 'Unknown integration type'
        };
    }
  } catch (error) {
    return {
      success: false,
      message: error.message
    };
  }
}

/**
 * Process payment gateway event
 */
async function processPaymentGatewayEvent(eventType, eventData) {
  switch (eventType) {
    case 'payment.success':
      return await processSuccessfulPayment(eventData);
    case 'payment.failed':
      return await processFailedPayment(eventData);
    case 'payment.refunded':
      return await processRefundedPayment(eventData);
    default:
      return {
        success: false,
        message: 'Unknown payment event type'
      };
  }
}

/**
 * Process successful payment
 */
async function processSuccessfulPayment(eventData) {
  // Create transaction record
  const Transaction = Parse.Object.extend('Transaction');
  const transaction = new Transaction();

  transaction.set('amount', eventData.amount);
  transaction.set('currency', eventData.currency);
  transaction.set('description', 'Payment received');
  transaction.set('status', 'completed');
  transaction.set('source', 'payment_gateway');
  transaction.set('externalTransactionId', eventData.transactionId);
  transaction.set('createdAt', new Date());

  await transaction.save(null, { useMasterKey: true });

  // Perform AML analysis
  await Parse.Cloud.run('analyzeAMLTransaction', {
    transactionId: transaction.id
  }, { useMasterKey: true });

  return {
    success: true,
    message: 'Payment processed successfully',
    transactionId: transaction.id
  };
}

/**
 * Process failed payment
 */
async function processFailedPayment(eventData) {
  // Create transaction record
  const Transaction = Parse.Object.extend('Transaction');
  const transaction = new Transaction();

  transaction.set('amount', eventData.amount);
  transaction.set('currency', eventData.currency);
  transaction.set('description', 'Payment failed');
  transaction.set('status', 'failed');
  transaction.set('source', 'payment_gateway');
  transaction.set('externalTransactionId', eventData.transactionId);
  transaction.set('errorDetails', eventData.error);
  transaction.set('createdAt', new Date());

  await transaction.save(null, { useMasterKey: true });

  // Create alert for failed payment
  const Alert = Parse.Object.extend('Alert');
  const alert = new Alert();
  alert.set('type', 'payment');
  alert.set('severity', 'medium');
  alert.set('title', 'Payment Failed');
  alert.set('description', `Payment failed: ${eventData.error || 'Unknown error'}`);
  alert.set('transactionId', transaction.id);
  alert.set('isResolved', false);
  alert.set('createdAt', new Date());
  await alert.save(null, { useMasterKey: true });

  return {
    success: true,
    message: 'Failed payment processed',
    transactionId: transaction.id
  };
}

/**
 * Process refunded payment
 */
async function processRefundedPayment(eventData) {
  // Get original transaction
  const Transaction = Parse.Object.extend('Transaction');
  const query = new Parse.Query(Transaction);
  query.equalTo('externalTransactionId', eventData.originalTransactionId);
  const originalTransaction = await query.first({ useMasterKey: true });

  if (originalTransaction) {
    // Create refund transaction
    const refundTransaction = new Transaction();
    refundTransaction.set('amount', eventData.amount);
    refundTransaction.set('currency', eventData.currency);
    refundTransaction.set('description', 'Payment refunded');
    refundTransaction.set('status', 'completed');
    refundTransaction.set('source', 'payment_gateway');
    refundTransaction.set('externalTransactionId', eventData.transactionId);
    refundTransaction.set('relatedTransactionId', originalTransaction.id);
    refundTransaction.set('createdAt', new Date());

    await refundTransaction.save(null, { useMasterKey: true });

    // Check for suspicious refund pattern
    await checkRefundPattern(originalTransaction.get('userId'), refundTransaction);

    return {
      success: true,
      message: 'Refund processed successfully',
      refundTransactionId: refundTransaction.id
    };
  }

  return {
    success: false,
    message: 'Original transaction not found'
  };
}
