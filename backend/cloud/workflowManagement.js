const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Workflow Management

/**
 * Create workflow
 */
Parse.Cloud.define('createWorkflow', async (request) => {
  const user = request.user;
  const { 
    name, 
    description, 
    workflowType, 
    steps,
    triggers,
    conditions 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create workflows');
  }

  if (!name || !workflowType || !steps || steps.length === 0) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Name, workflow type and steps are required');
  }

  try {
    // Validate workflow type
    const validTypes = ['aml_review', 'kyc_verification', 'case_investigation', 'alert_response', 'report_generation'];
    if (!validTypes.includes(workflowType)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid workflow type');
    }

    // Validate steps
    for (const step of steps) {
      if (!step.name || !step.action) {
        throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Each step must have a name and action');
      }
    }

    // Create workflow record
    const Workflow = Parse.Object.extend('Workflow');
    const workflow = new Workflow();

    workflow.set('name', name);
    workflow.set('description', description || '');
    workflow.set('workflowType', workflowType);
    workflow.set('steps', steps);
    if (triggers) {
      workflow.set('triggers', triggers);
    }
    if (conditions) {
      workflow.set('conditions', conditions);
    }
    workflow.set('isActive', true);
    workflow.set('createdBy', user.id);
    workflow.set('createdAt', new Date());

    await workflow.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'WORKFLOW_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      workflowId: workflow.id,
      name,
      workflowType,
      stepsCount: steps.length
    });
    await auditLog.save(null, { useMasterKey: true });

    return workflow.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get workflows
 */
Parse.Cloud.define('getWorkflows', async (request) => {
  const user = request.user;
  const { workflowType, isActive, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view workflows');
  }

  try {
    const Workflow = Parse.Object.extend('Workflow');
    const query = new Parse.Query(Workflow);

    if (workflowType) {
      query.equalTo('workflowType', workflowType);
    }

    if (isActive !== undefined) {
      query.equalTo('isActive', isActive);
    }

    query.descending('createdAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(w => w.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update workflow
 */
Parse.Cloud.define('updateWorkflow', async (request) => {
  const user = request.user;
  const { workflowId, name, description, steps, triggers, conditions, isActive } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update workflows');
  }

  if (!workflowId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Workflow ID is required');
  }

  try {
    const Workflow = Parse.Object.extend('Workflow');
    const query = new Parse.Query(Workflow);
    const workflow = await query.get(workflowId, { useMasterKey: true });

    if (!workflow) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Workflow not found');
    }

    const oldValues = {
      name: workflow.get('name'),
      description: workflow.get('description'),
      steps: workflow.get('steps'),
      triggers: workflow.get('triggers'),
      conditions: workflow.get('conditions'),
      isActive: workflow.get('isActive')
    };

    // Update workflow fields
    if (name) workflow.set('name', name);
    if (description !== undefined) workflow.set('description', description);
    if (steps) workflow.set('steps', steps);
    if (triggers) workflow.set('triggers', triggers);
    if (conditions) workflow.set('conditions', conditions);
    if (isActive !== undefined) workflow.set('isActive', isActive);

    workflow.set('updatedBy', user.id);
    workflow.set('updatedAt', new Date());

    await workflow.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'WORKFLOW_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      workflowId,
      name: workflow.get('name'),
      changes: {
        name: name !== oldValues.name,
        description: description !== oldValues.description,
        steps: steps !== oldValues.steps,
        triggers: triggers !== oldValues.triggers,
        conditions: conditions !== oldValues.conditions,
        isActive: isActive !== oldValues.isActive
      }
    });
    await auditLog.save(null, { useMasterKey: true });

    return workflow.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Execute workflow
 */
Parse.Cloud.define('executeWorkflow', async (request) => {
  const user = request.user;
  const { workflowId, triggerData } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to execute workflows');
  }

  if (!workflowId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Workflow ID is required');
  }

  try {
    const Workflow = Parse.Object.extend('Workflow');
    const query = new Parse.Query(Workflow);
    const workflow = await query.get(workflowId, { useMasterKey: true });

    if (!workflow) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Workflow not found');
    }

    if (!workflow.get('isActive')) {
      throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'Workflow is not active');
    }

    // Create workflow execution record
    const WorkflowExecution = Parse.Object.extend('WorkflowExecution');
    const execution = new WorkflowExecution();

    execution.set('workflowId', workflowId);
    execution.set('workflowName', workflow.get('name'));
    execution.set('workflowType', workflow.get('workflowType'));
    execution.set('triggeredBy', user.id);
    execution.set('triggerData', triggerData);
    execution.set('status', 'in_progress');
    execution.set('startedAt', new Date());

    await execution.save(null, { useMasterKey: true });

    // Execute workflow steps
    const executionResult = await executeWorkflowSteps(workflow, execution, user);

    // Update execution record
    execution.set('status', executionResult.status);
    execution.set('result', executionResult.result);
    execution.set('completedAt', new Date());
    await execution.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'WORKFLOW_EXECUTED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      executionId: execution.id,
      workflowId,
      workflowName: workflow.get('name'),
      status: executionResult.status,
      stepsCompleted: executionResult.stepsCompleted
    });
    await auditLog.save(null, { useMasterKey: true });

    return execution.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Execute workflow steps
 */
async function executeWorkflowSteps(workflow, execution, user) {
  const steps = workflow.get('steps');
  const triggerData = execution.get('triggerData');
  const executionSteps = [];
  let currentStepIndex = 0;
  let executionStatus = 'completed';
  let executionResult = {};

  for (const step of steps) {
    const stepExecution = {
      stepName: step.name,
      action: step.action,
      status: 'in_progress',
      startedAt: new Date()
    };

    try {
      // Check if step conditions are met
      if (step.conditions) {
        const conditionsMet = await evaluateStepConditions(step.conditions, triggerData);
        if (!conditionsMet) {
          stepExecution.status = 'skipped';
          stepExecution.completedAt = new Date();
          stepExecution.result = { message: 'Step conditions not met' };
          executionSteps.push(stepExecution);
          continue;
        }
      }

      // Execute step action
      const stepResult = await executeStepAction(step.action, step.parameters, triggerData, user);

      stepExecution.status = 'completed';
      stepExecution.completedAt = new Date();
      stepExecution.result = stepResult;
      executionSteps.push(stepExecution);

      // Store step result for next steps
      triggerData[step.name] = stepResult;

    } catch (error) {
      stepExecution.status = 'failed';
      stepExecution.completedAt = new Date();
      stepExecution.error = error.message;
      executionSteps.push(stepExecution);

      executionStatus = 'failed';
      executionResult = {
        error: error.message,
        failedAtStep: step.name
      };

      // Stop execution on failure
      break;
    }

    currentStepIndex++;
  }

  if (executionStatus !== 'failed') {
    executionResult = {
      message: 'Workflow completed successfully',
      stepsExecuted: executionSteps.length
    };
  }

  return {
    status: executionStatus,
    result: executionResult,
    stepsCompleted: executionSteps.length,
    stepsTotal: steps.length,
    steps: executionSteps
  };
}

/**
 * Evaluate step conditions
 */
async function evaluateStepConditions(conditions, data) {
  for (const condition of conditions) {
    const { field, operator, value } = condition;
    const dataValue = getNestedValue(data, field);

    let conditionMet = false;
    switch (operator) {
      case 'equals':
        conditionMet = dataValue === value;
        break;
      case 'not_equals':
        conditionMet = dataValue !== value;
        break;
      case 'greater_than':
        conditionMet = dataValue > value;
        break;
      case 'less_than':
        conditionMet = dataValue < value;
        break;
      case 'contains':
        conditionMet = dataValue && dataValue.includes(value);
        break;
      case 'not_contains':
        conditionMet = !dataValue || !dataValue.includes(value);
        break;
      case 'in':
        conditionMet = value.includes(dataValue);
        break;
      case 'not_in':
        conditionMet = !value.includes(dataValue);
        break;
    }

    if (!conditionMet) {
      return false;
    }
  }

  return true;
}

/**
 * Execute step action
 */
async function executeStepAction(action, parameters, data, user) {
  switch (action) {
    case 'create_alert':
      return await createAlertAction(parameters, data, user);
    case 'send_notification':
      return await sendNotificationAction(parameters, data, user);
    case 'update_case':
      return await updateCaseAction(parameters, data, user);
    case 'assign_case':
      return await assignCaseAction(parameters, data, user);
    case 'run_aml_check':
      return await runAMLCheckAction(parameters, data, user);
    case 'run_kyc_check':
      return await runKYCCheckAction(parameters, data, user);
    case 'generate_report':
      return await generateReportAction(parameters, data, user);
    case 'call_api':
      return await callAPIAction(parameters, data, user);
    case 'log_event':
      return await logEventAction(parameters, data, user);
    default:
      throw new Error(`Unknown action: ${action}`);
  }
}

/**
 * Get nested value from object
 */
function getNestedValue(obj, path) {
  return path.split('.').reduce((current, key) => current && current[key], obj);
}

/**
 * Create alert action
 */
async function createAlertAction(parameters, data, user) {
  try {
    const Alert = Parse.Object.extend('Alert');
    const alert = new Alert();

    alert.set('type', parameters.type || 'workflow');
    alert.set('severity', parameters.severity || 'medium');
    alert.set('title', parameters.title || 'Workflow Alert');
    alert.set('description', parameters.description || 'Alert created by workflow');
    alert.set('metadata', {
      workflowExecution: data,
      parameters
    });
    alert.set('isResolved', false);
    alert.set('createdAt', new Date());
    alert.set('createdBy', user.id);

    await alert.save(null, { useMasterKey: true });

    return {
      success: true,
      alertId: alert.id,
      message: 'Alert created successfully'
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Send notification action
 */
async function sendNotificationAction(parameters, data, user) {
  try {
    const recipients = parameters.recipients || [user.id];
    const Notification = Parse.Object.extend('Notification');
    const notification = new Notification();

    notification.set('type', 'workflow');
    notification.set('title', parameters.title || 'Workflow Notification');
    notification.set('message', parameters.message || 'Notification from workflow');
    notification.set('recipients', recipients);
    notification.set('channels', parameters.channels || ['in_app']);
    notification.set('metadata', {
      workflowExecution: data,
      parameters
    });
    notification.set('status', 'pending');
    notification.set('createdBy', user.id);
    notification.set('createdAt', new Date());

    await notification.save(null, { useMasterKey: true });

    return {
      success: true,
      notificationId: notification.id,
      message: 'Notification sent successfully'
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Update case action
 */
async function updateCaseAction(parameters, data, user) {
  try {
    const Case = Parse.Object.extend('Case');
    const query = new Parse.Query(Case);
    const caseRecord = await query.get(parameters.caseId, { useMasterKey: true });

    if (parameters.status) {
      caseRecord.set('status', parameters.status);
    }
    if (parameters.priority) {
      caseRecord.set('priority', parameters.priority);
    }
    if (parameters.assignedTo) {
      caseRecord.set('assignedTo', parameters.assignedTo);
    }
    caseRecord.set('updatedBy', user.id);
    caseRecord.set('updatedAt', new Date());

    await caseRecord.save(null, { useMasterKey: true });

    return {
      success: true,
      caseId: caseRecord.id,
      message: 'Case updated successfully'
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Assign case action
 */
async function assignCaseAction(parameters, data, user) {
  try {
    const Case = Parse.Object.extend('Case');
    const query = new Parse.Query(Case);
    const caseRecord = await query.get(parameters.caseId, { useMasterKey: true });

    caseRecord.set('assignedTo', parameters.assignedTo || user.id);
    caseRecord.set('updatedBy', user.id);
    caseRecord.set('updatedAt', new Date());

    await caseRecord.save(null, { useMasterKey: true });

    return {
      success: true,
      caseId: caseRecord.id,
      message: 'Case assigned successfully'
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Run AML check action
 */
async function runAMLCheckAction(parameters, data, user) {
  try {
    const transactionId = parameters.transactionId || data.transactionId;
    if (!transactionId) {
      throw new Error('Transaction ID is required for AML check');
    }

    const result = await Parse.Cloud.run('analyzeAMLTransaction', {
      transactionId
    }, { useMasterKey: true });

    return {
      success: true,
      result,
      message: 'AML check completed successfully'
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Run KYC check action
 */
async function runKYCCheckAction(parameters, data, user) {
  try {
    const userId = parameters.userId || data.userId;
    if (!userId) {
      throw new Error('User ID is required for KYC check');
    }

    const result = await Parse.Cloud.run('performKYCCheck', {
      userId
    }, { useMasterKey: true });

    return {
      success: true,
      result,
      message: 'KYC check completed successfully'
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Generate report action
 */
async function generateReportAction(parameters, data, user) {
  try {
    const reportType = parameters.reportType || 'aml';
    const startDate = parameters.startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const endDate = parameters.endDate || new Date();

    let result;
    switch (reportType) {
      case 'aml':
        result = await Parse.Cloud.run('generateAMLReport', {
          startDate,
          endDate
        }, { useMasterKey: true });
        break;
      case 'compliance':
        result = await Parse.Cloud.run('generateComplianceReport', {
          startDate,
          endDate
        }, { useMasterKey: true });
        break;
      default:
        throw new Error(`Unknown report type: ${reportType}`);
    }

    return {
      success: true,
      result,
      message: 'Report generated successfully'
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Call API action
 */
async function callAPIAction(parameters, data, user) {
  try {
    const axios = require('axios');
    const response = await axios({
      method: parameters.method || 'POST',
      url: parameters.url,
      headers: parameters.headers || {},
      data: parameters.body || data,
      timeout: parameters.timeout || 10000
    });

    return {
      success: true,
      status: response.status,
      data: response.data,
      message: 'API call completed successfully'
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Log event action
 */
async function logEventAction(parameters, data, user) {
  try {
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();

    auditLog.set('action', parameters.action || 'WORKFLOW_EVENT');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      workflowExecution: data,
      parameters
    });
    auditLog.set('createdAt', new Date());

    await auditLog.save(null, { useMasterKey: true });

    return {
      success: true,
      message: 'Event logged successfully'
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Get workflow executions
 */
Parse.Cloud.define('getWorkflowExecutions', async (request) => {
  const user = request.user;
  const { workflowId, status, startDate, endDate, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view workflow executions');
  }

  try {
    const WorkflowExecution = Parse.Object.extend('WorkflowExecution');
    const query = new Parse.Query(WorkflowExecution);

    if (workflowId) {
      query.equalTo('workflowId', workflowId);
    }

    if (status) {
      query.equalTo('status', status);
    }

    if (startDate) {
      query.greaterThanOrEqualTo('startedAt', new Date(startDate));
    }

    if (endDate) {
      query.lessThanOrEqualTo('startedAt', new Date(endDate));
    }

    query.descending('startedAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(e => e.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});
