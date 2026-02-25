const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Scheduled Tasks Management

/**
 * Create scheduled task
 */
Parse.Cloud.define('createScheduledTask', async (request) => {
  const user = request.user;
  const { 
    taskName, 
    taskType, 
    schedule, 
    parameters,
    description,
    priority 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create scheduled tasks');
  }

  if (!taskName || !taskType || !schedule) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Task name, type and schedule are required');
  }

  try {
    // Validate task type
    const validTaskTypes = ['data_sync', 'report_generation', 'data_cleanup', 'notification', 'backup', 'health_check', 'data_export'];
    if (!validTaskTypes.includes(taskType)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid task type');
    }

    // Validate schedule
    const validScheduleTypes = ['once', 'daily', 'weekly', 'monthly', 'cron'];
    if (!validScheduleTypes.includes(schedule.type)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid schedule type');
    }

    // Create scheduled task record
    const ScheduledTask = Parse.Object.extend('ScheduledTask');
    const task = new ScheduledTask();

    task.set('taskName', taskName);
    task.set('taskType', taskType);
    task.set('schedule', schedule);
    if (description) {
      task.set('description', description);
    }
    if (parameters) {
      task.set('parameters', parameters);
    }
    task.set('priority', priority || 'medium');
    task.set('status', 'active');
    task.set('createdBy', user.id);
    task.set('createdAt', new Date());

    await task.save(null, { useMasterKey: true });

    // Schedule the task
    await scheduleTask(task);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SCHEDULED_TASK_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      taskId: task.id,
      taskName,
      taskType,
      schedule
    });
    await auditLog.save(null, { useMasterKey: true });

    return task.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Schedule task
 */
async function scheduleTask(task) {
  try {
    const schedule = task.get('schedule');
    const taskType = task.get('taskType');

    // In a real implementation, this would use a job scheduler
    // like node-cron, bull, or AWS EventBridge

    switch (schedule.type) {
      case 'once':
        await scheduleOnceTask(task, schedule.datetime);
        break;
      case 'daily':
        await scheduleDailyTask(task, schedule.time);
        break;
      case 'weekly':
        await scheduleWeeklyTask(task, schedule.day, schedule.time);
        break;
      case 'monthly':
        await scheduleMonthlyTask(task, schedule.day, schedule.time);
        break;
      case 'cron':
        await scheduleCronTask(task, schedule.expression);
        break;
    }

    return { success: true };
  } catch (error) {
    console.error('Error scheduling task:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Schedule once task
 */
async function scheduleOnceTask(task, datetime) {
  const executionDate = new Date(datetime);
  const now = new Date();

  if (executionDate <= now) {
    throw new Error('Execution date must be in the future');
  }

  const delay = executionDate.getTime() - now.getTime();

  setTimeout(async () => {
    await executeTask(task.id);
  }, delay);

  console.log(`Task ${task.id} scheduled for ${executionDate}`);
}

/**
 * Schedule daily task
 */
async function scheduleDailyTask(task, time) {
  const [hours, minutes] = time.split(':').map(Number);

  const cronExpression = `${minutes} ${hours} * * *`;

  // In a real implementation, this would use a cron scheduler
  console.log(`Daily task ${task.id} scheduled for ${time} with cron: ${cronExpression}`);
}

/**
 * Schedule weekly task
 */
async function scheduleWeeklyTask(task, day, time) {
  const [hours, minutes] = time.split(':').map(Number);
  const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const dayIndex = days.indexOf(day.toLowerCase());

  if (dayIndex === -1) {
    throw new Error('Invalid day of week');
  }

  const cronExpression = `${minutes} ${hours} * * ${dayIndex}`;

  // In a real implementation, this would use a cron scheduler
  console.log(`Weekly task ${task.id} scheduled for ${day} at ${time} with cron: ${cronExpression}`);
}

/**
 * Schedule monthly task
 */
async function scheduleMonthlyTask(task, day, time) {
  const [hours, minutes] = time.split(':').map(Number);
  const dayOfMonth = parseInt(day);

  if (dayOfMonth < 1 || dayOfMonth > 31) {
    throw new Error('Invalid day of month');
  }

  const cronExpression = `${minutes} ${hours} ${dayOfMonth} * *`;

  // In a real implementation, this would use a cron scheduler
  console.log(`Monthly task ${task.id} scheduled for day ${day} at ${time} with cron: ${cronExpression}`);
}

/**
 * Schedule cron task
 */
async function scheduleCronTask(task, expression) {
  // Validate cron expression
  const cronParts = expression.split(' ');
  if (cronParts.length !== 5) {
    throw new Error('Invalid cron expression');
  }

  // In a real implementation, this would use a cron scheduler
  console.log(`Cron task ${task.id} scheduled with expression: ${expression}`);
}

/**
 * Execute task
 */
async function executeTask(taskId) {
  try {
    const ScheduledTask = Parse.Object.extend('ScheduledTask');
    const query = new Parse.Query(ScheduledTask);
    const task = await query.get(taskId, { useMasterKey: true });

    if (!task) {
      throw new Error('Task not found');
    }

    if (task.get('status') !== 'active') {
      throw new Error('Task is not active');
    }

    // Create task execution record
    const TaskExecution = Parse.Object.extend('TaskExecution');
    const execution = new TaskExecution();

    execution.set('taskId', taskId);
    execution.set('taskName', task.get('taskName'));
    execution.set('taskType', task.get('taskType'));
    execution.set('parameters', task.get('parameters'));
    execution.set('status', 'in_progress');
    execution.set('startedAt', new Date());

    await execution.save(null, { useMasterKey: true });

    // Execute task based on type
    const result = await executeTaskByType(task, execution);

    // Update execution record
    execution.set('status', result.success ? 'completed' : 'failed');
    execution.set('result', result);
    execution.set('completedAt', new Date());
    await execution.save(null, { useMasterKey: true });

    // Update task last execution
    task.set('lastExecutionAt', new Date());
    task.set('lastExecutionStatus', result.success ? 'success' : 'failed');
    await task.save(null, { useMasterKey: true });

    return result;
  } catch (error) {
    console.error('Error executing task:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Execute task by type
 */
async function executeTaskByType(task, execution) {
  const taskType = task.get('taskType');
  const parameters = task.get('parameters');

  try {
    switch (taskType) {
      case 'data_sync':
        return await executeDataSyncTask(parameters);
      case 'report_generation':
        return await executeReportGenerationTask(parameters);
      case 'data_cleanup':
        return await executeDataCleanupTask(parameters);
      case 'notification':
        return await executeNotificationTask(parameters);
      case 'backup':
        return await executeBackupTask(parameters);
      case 'health_check':
        return await executeHealthCheckTask(parameters);
      case 'data_export':
        return await executeDataExportTask(parameters);
      default:
        throw new Error(`Unknown task type: ${taskType}`);
    }
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Execute data sync task
 */
async function executeDataSyncTask(parameters) {
  try {
    // In a real implementation, this would sync data
    // from external sources

    console.log('Executing data sync task');

    return {
      success: true,
      message: 'Data sync completed successfully',
      recordsSynced: Math.floor(Math.random() * 100) + 50
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Execute report generation task
 */
async function executeReportGenerationTask(parameters) {
  try {
    // In a real implementation, this would generate reports
    console.log('Executing report generation task');

    return {
      success: true,
      message: 'Report generated successfully',
      reportId: `RPT-${Date.now()}`
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Execute data cleanup task
 */
async function executeDataCleanupTask(parameters) {
  try {
    // In a real implementation, this would clean up old data
    console.log('Executing data cleanup task');

    return {
      success: true,
      message: 'Data cleanup completed successfully',
      recordsDeleted: Math.floor(Math.random() * 50) + 10
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Execute notification task
 */
async function executeNotificationTask(parameters) {
  try {
    // In a real implementation, this would send notifications
    console.log('Executing notification task');

    return {
      success: true,
      message: 'Notifications sent successfully',
      notificationsSent: Math.floor(Math.random() * 20) + 5
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Execute backup task
 */
async function executeBackupTask(parameters) {
  try {
    // In a real implementation, this would perform backup
    console.log('Executing backup task');

    return {
      success: true,
      message: 'Backup completed successfully',
      backupId: `BKP-${Date.now()}`
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Execute health check task
 */
async function executeHealthCheckTask(parameters) {
  try {
    // In a real implementation, this would perform health checks
    console.log('Executing health check task');

    return {
      success: true,
      message: 'Health check completed successfully',
      healthStatus: 'healthy'
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Execute data export task
 */
async function executeDataExportTask(parameters) {
  try {
    // In a real implementation, this would export data
    console.log('Executing data export task');

    return {
      success: true,
      message: 'Data export completed successfully',
      exportId: `EXP-${Date.now()}`
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Get scheduled tasks
 */
Parse.Cloud.define('getScheduledTasks', async (request) => {
  const user = request.user;
  const { taskType, status, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view scheduled tasks');
  }

  try {
    const ScheduledTask = Parse.Object.extend('ScheduledTask');
    const query = new Parse.Query(ScheduledTask);

    if (taskType) {
      query.equalTo('taskType', taskType);
    }

    if (status) {
      query.equalTo('status', status);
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

/**
 * Update scheduled task
 */
Parse.Cloud.define('updateScheduledTask', async (request) => {
  const user = request.user;
  const { taskId, taskName, schedule, parameters, description, priority, status } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update scheduled tasks');
  }

  if (!taskId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Task ID is required');
  }

  try {
    const ScheduledTask = Parse.Object.extend('ScheduledTask');
    const query = new Parse.Query(ScheduledTask);
    const task = await query.get(taskId, { useMasterKey: true });

    if (!task) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Scheduled task not found');
    }

    const oldValues = {
      taskName: task.get('taskName'),
      schedule: task.get('schedule'),
      parameters: task.get('parameters'),
      description: task.get('description'),
      priority: task.get('priority'),
      status: task.get('status')
    };

    // Update task fields
    if (taskName) task.set('taskName', taskName);
    if (schedule) task.set('schedule', schedule);
    if (parameters) task.set('parameters', parameters);
    if (description) task.set('description', description);
    if (priority) task.set('priority', priority);
    if (status) task.set('status', status);

    task.set('updatedBy', user.id);
    task.set('updatedAt', new Date());

    await task.save(null, { useMasterKey: true });

    // Reschedule if schedule changed
    if (schedule && schedule !== oldValues.schedule) {
      await scheduleTask(task);
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SCHEDULED_TASK_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      taskId,
      taskName: task.get('taskName'),
      changes: {
        taskName: taskName !== oldValues.taskName,
        schedule: schedule !== oldValues.schedule,
        parameters: parameters !== oldValues.parameters,
        description: description !== oldValues.description,
        priority: priority !== oldValues.priority,
        status: status !== oldValues.status
      }
    });
    await auditLog.save(null, { useMasterKey: true });

    return task.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Delete scheduled task
 */
Parse.Cloud.define('deleteScheduledTask', async (request) => {
  const user = request.user;
  const { taskId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to delete scheduled tasks');
  }

  if (!taskId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Task ID is required');
  }

  try {
    const ScheduledTask = Parse.Object.extend('ScheduledTask');
    const query = new Parse.Query(ScheduledTask);
    const task = await query.get(taskId, { useMasterKey: true });

    if (!task) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Scheduled task not found');
    }

    await task.destroy({ useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SCHEDULED_TASK_DELETED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      taskId,
      taskName: task.get('taskName'),
      taskType: task.get('taskType')
    });
    await auditLog.save(null, { useMasterKey: true });

    return { success: true };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get task execution history
 */
Parse.Cloud.define('getTaskExecutionHistory', async (request) => {
  const user = request.user;
  const { taskId, startDate, endDate, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view task execution history');
  }

  try {
    const TaskExecution = Parse.Object.extend('TaskExecution');
    const query = new Parse.Query(TaskExecution);

    if (taskId) {
      query.equalTo('taskId', taskId);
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
