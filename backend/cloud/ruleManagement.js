const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Rule Management

/**
 * Create a new AML rule
 */
Parse.Cloud.define('createAMLRule', async (request) => {
  const user = request.user;
  const { 
    name, 
    description, 
    ruleType, 
    conditions, 
    actions, 
    priority,
    isActive 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create AML rules');
  }

  if (!name || !ruleType || !conditions || !actions) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Name, rule type, conditions and actions are required');
  }

  try {
    // Validate rule type
    const validRuleTypes = ['transaction', 'user', 'pattern', 'geographic', 'temporal'];
    if (!validRuleTypes.includes(ruleType)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid rule type');
    }

    // Create rule record
    const AMLRule = Parse.Object.extend('AMLRule');
    const rule = new AMLRule();

    rule.set('name', name);
    rule.set('description', description || '');
    rule.set('ruleType', ruleType);
    rule.set('conditions', conditions);
    rule.set('actions', actions);
    rule.set('priority', priority || 5);
    rule.set('isActive', isActive !== undefined ? isActive : true);
    rule.set('createdBy', user.id);
    rule.set('createdAt', new Date());

    await rule.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'AML_RULE_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      ruleId: rule.id,
      name,
      ruleType,
      priority: rule.get('priority')
    });
    await auditLog.save(null, { useMasterKey: true });

    return rule.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get all AML rules
 */
Parse.Cloud.define('getAMLRules', async (request) => {
  const user = request.user;
  const { ruleType, isActive, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view AML rules');
  }

  try {
    const AMLRule = Parse.Object.extend('AMLRule');
    const query = new Parse.Query(AMLRule);

    if (ruleType) {
      query.equalTo('ruleType', ruleType);
    }

    if (isActive !== undefined) {
      query.equalTo('isActive', isActive);
    }

    query.ascending('priority');
    query.descending('createdAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(r => r.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update AML rule
 */
Parse.Cloud.define('updateAMLRule', async (request) => {
  const user = request.user;
  const { ruleId, name, description, conditions, actions, priority, isActive } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update AML rules');
  }

  if (!ruleId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Rule ID is required');
  }

  try {
    const AMLRule = Parse.Object.extend('AMLRule');
    const query = new Parse.Query(AMLRule);
    const rule = await query.get(ruleId, { useMasterKey: true });

    if (!rule) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Rule not found');
    }

    const oldValues = {
      name: rule.get('name'),
      description: rule.get('description'),
      conditions: rule.get('conditions'),
      actions: rule.get('actions'),
      priority: rule.get('priority'),
      isActive: rule.get('isActive')
    };

    // Update rule fields
    if (name) rule.set('name', name);
    if (description !== undefined) rule.set('description', description);
    if (conditions) rule.set('conditions', conditions);
    if (actions) rule.set('actions', actions);
    if (priority !== undefined) rule.set('priority', priority);
    if (isActive !== undefined) rule.set('isActive', isActive);

    rule.set('updatedBy', user.id);
    rule.set('updatedAt', new Date());

    await rule.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'AML_RULE_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      ruleId,
      changes: {
        name: name !== oldValues.name,
        description: description !== oldValues.description,
        conditions: conditions !== oldValues.conditions,
        actions: actions !== oldValues.actions,
        priority: priority !== oldValues.priority,
        isActive: isActive !== oldValues.isActive
      }
    });
    await auditLog.save(null, { useMasterKey: true });

    return rule.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Delete AML rule
 */
Parse.Cloud.define('deleteAMLRule', async (request) => {
  const user = request.user;
  const { ruleId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to delete AML rules');
  }

  if (!ruleId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Rule ID is required');
  }

  try {
    const AMLRule = Parse.Object.extend('AMLRule');
    const query = new Parse.Query(AMLRule);
    const rule = await query.get(ruleId, { useMasterKey: true });

    if (!rule) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Rule not found');
    }

    await rule.destroy({ useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'AML_RULE_DELETED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      ruleId,
      ruleName: rule.get('name')
    });
    await auditLog.save(null, { useMasterKey: true });

    return { success: true };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Test AML rule
 */
Parse.Cloud.define('testAMLRule', async (request) => {
  const user = request.user;
  const { ruleId, testData } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to test AML rules');
  }

  if (!ruleId || !testData) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Rule ID and test data are required');
  }

  try {
    const AMLRule = Parse.Object.extend('AMLRule');
    const query = new Parse.Query(AMLRule);
    const rule = await query.get(ruleId, { useMasterKey: true });

    if (!rule) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Rule not found');
    }

    // Test rule against test data
    const testResult = await evaluateRule(rule, testData);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'AML_RULE_TESTED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      ruleId,
      ruleName: rule.get('name'),
      testResult
    });
    await auditLog.save(null, { useMasterKey: true });

    return testResult;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Evaluate rule against data
 */
async function evaluateRule(rule, data) {
  const conditions = rule.get('conditions');
  const actions = rule.get('actions');

  // Evaluate conditions
  const conditionResults = [];
  let allConditionsMet = true;

  for (const condition of conditions) {
    const result = await evaluateCondition(condition, data);
    conditionResults.push({
      condition,
      result
    });

    if (!result) {
      allConditionsMet = false;
      if (rule.get('ruleLogic') === 'AND') {
        break;
      }
    }
  }

  // Determine if rule is triggered
  const ruleTriggered = rule.get('ruleLogic') === 'AND' 
    ? allConditionsMet 
    : conditionResults.some(r => r.result);

  // Execute actions if rule is triggered
  let actionResults = [];
  if (ruleTriggered) {
    for (const action of actions) {
      const result = await executeAction(action, data);
      actionResults.push({
        action,
        result
      });
    }
  }

  return {
    ruleTriggered,
    conditionResults,
    actionResults,
    evaluatedAt: new Date()
  };
}

/**
 * Evaluate condition
 */
async function evaluateCondition(condition, data) {
  const { field, operator, value } = condition;
  const dataValue = getNestedValue(data, field);

  switch (operator) {
    case 'equals':
      return dataValue === value;
    case 'not_equals':
      return dataValue !== value;
    case 'greater_than':
      return dataValue > value;
    case 'less_than':
      return dataValue < value;
    case 'greater_or_equal':
      return dataValue >= value;
    case 'less_or_equal':
      return dataValue <= value;
    case 'contains':
      return dataValue && dataValue.includes(value);
    case 'not_contains':
      return !dataValue || !dataValue.includes(value);
    case 'in':
      return value.includes(dataValue);
    case 'not_in':
      return !value.includes(dataValue);
    case 'regex':
      return new RegExp(value).test(dataValue);
    default:
      return false;
  }
}

/**
 * Get nested value from object
 */
function getNestedValue(obj, path) {
  return path.split('.').reduce((current, key) => current && current[key], obj);
}

/**
 * Execute action
 */
async function executeAction(action, data) {
  const { type, parameters } = action;

  switch (type) {
    case 'create_alert':
      return await createAlertAction(parameters, data);
    case 'block_transaction':
      return await blockTransactionAction(parameters, data);
    case 'flag_user':
      return await flagUserAction(parameters, data);
    case 'send_notification':
      return await sendNotificationAction(parameters, data);
    case 'log_event':
      return await logEventAction(parameters, data);
    default:
      return { success: false, error: 'Unknown action type' };
  }
}

/**
 * Create alert action
 */
async function createAlertAction(parameters, data) {
  try {
    const Alert = Parse.Object.extend('Alert');
    const alert = new Alert();

    alert.set('type', parameters.alertType || 'aml');
    alert.set('severity', parameters.severity || 'medium');
    alert.set('title', parameters.title || 'AML Rule Triggered');
    alert.set('description', parameters.description || '');
    alert.set('isResolved', false);

    if (data.transactionId) {
      alert.set('transactionId', data.transactionId);
    }

    if (data.userId) {
      alert.set('userId', data.userId);
    }

    alert.set('metadata', {
      ruleId: parameters.ruleId,
      ruleName: parameters.ruleName,
      triggeredData: data
    });

    await alert.save(null, { useMasterKey: true });

    return { success: true, alertId: alert.id };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

/**
 * Block transaction action
 */
async function blockTransactionAction(parameters, data) {
  try {
    if (!data.transactionId) {
      return { success: false, error: 'Transaction ID not provided' };
    }

    const Transaction = Parse.Object.extend('Transaction');
    const query = new Parse.Query(Transaction);
    const transaction = await query.get(data.transactionId, { useMasterKey: true });

    if (!transaction) {
      return { success: false, error: 'Transaction not found' };
    }

    transaction.set('status', 'blocked');
    transaction.set('blockedBy', parameters.ruleId);
    transaction.set('blockedAt', new Date());
    transaction.set('blockReason', parameters.reason || 'AML Rule Triggered');

    await transaction.save(null, { useMasterKey: true });

    return { success: true, transactionId: data.transactionId };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

/**
 * Flag user action
 */
async function flagUserAction(parameters, data) {
  try {
    if (!data.userId) {
      return { success: false, error: 'User ID not provided' };
    }

    const userQuery = new Parse.Query(Parse.User);
    const user = await userQuery.get(data.userId, { useMasterKey: true });

    if (!user) {
      return { success: false, error: 'User not found' };
    }

    user.set('isFlagged', true);
    user.set('flaggedBy', parameters.ruleId);
    user.set('flaggedAt', new Date());
    user.set('flagReason', parameters.reason || 'AML Rule Triggered');

    await user.save(null, { useMasterKey: true });

    return { success: true, userId: data.userId };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

/**
 * Send notification action
 */
async function sendNotificationAction(parameters, data) {
  try {
    // In a real implementation, this would send notifications via email, SMS, push, etc.
    return { 
      success: true, 
      message: 'Notification sent',
      recipients: parameters.recipients
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

/**
 * Log event action
 */
async function logEventAction(parameters, data) {
  try {
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();

    auditLog.set('action', parameters.eventType || 'AML_RULE_TRIGGERED');
    auditLog.set('details', {
      ruleId: parameters.ruleId,
      ruleName: parameters.ruleName,
      triggeredData: data
    });

    await auditLog.save(null, { useMasterKey: true });

    return { success: true, logId: auditLog.id };
  } catch (error) {
    return { success: false, error: error.message };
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
