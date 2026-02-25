const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Case Management

/**
 * Create a new case
 */
Parse.Cloud.define('createCase', async (request) => {
  const user = request.user;
  const { 
    title, 
    description, 
    priority, 
    caseType, 
    relatedTransactionId,
    relatedAlertId,
    assignedTo 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!title || !description || !caseType) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Title, description and case type are required');
  }

  try {
    // Create case record
    const Case = Parse.Object.extend('Case');
    const newCase = new Case();

    newCase.set('title', title);
    newCase.set('description', description);
    newCase.set('priority', priority || 'medium');
    newCase.set('caseType', caseType);
    newCase.set('status', 'open');
    newCase.set('createdBy', user.id);
    newCase.set('createdAt', new Date());

    if (relatedTransactionId) {
      newCase.set('relatedTransactionId', relatedTransactionId);
    }

    if (relatedAlertId) {
      newCase.set('relatedAlertId', relatedAlertId);
    }

    if (assignedTo) {
      newCase.set('assignedTo', assignedTo);
    } else {
      newCase.set('assignedTo', user.id);
    }

    await newCase.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'CASE_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      caseId: newCase.id,
      title,
      caseType,
      priority: newCase.get('priority')
    });
    await auditLog.save(null, { useMasterKey: true });

    return newCase.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get all cases
 */
Parse.Cloud.define('getCases', async (request) => {
  const user = request.user;
  const { status, priority, caseType, assignedTo, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const Case = Parse.Object.extend('Case');
    const query = new Parse.Query(Case);

    if (status) {
      query.equalTo('status', status);
    }

    if (priority) {
      query.equalTo('priority', priority);
    }

    if (caseType) {
      query.equalTo('caseType', caseType);
    }

    if (assignedTo) {
      query.equalTo('assignedTo', assignedTo);
    }

    query.descending('createdAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(c => c.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get case details
 */
Parse.Cloud.define('getCaseDetails', async (request) => {
  const user = request.user;
  const { caseId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!caseId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Case ID is required');
  }

  try {
    const Case = Parse.Object.extend('Case');
    const query = new Parse.Query(Case);
    const caseRecord = await query.get(caseId, { useMasterKey: true });

    if (!caseRecord) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Case not found');
    }

    // Get case activities
    const CaseActivity = Parse.Object.extend('CaseActivity');
    const activityQuery = new Parse.Query(CaseActivity);
    activityQuery.equalTo('caseId', caseId);
    activityQuery.ascending('createdAt');
    const activities = await activityQuery.find({ useMasterKey: true });

    return {
      case: caseRecord.toJSON(),
      activities: activities.map(a => a.toJSON())
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update case
 */
Parse.Cloud.define('updateCase', async (request) => {
  const user = request.user;
  const { caseId, title, description, priority, status, assignedTo } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!caseId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Case ID is required');
  }

  try {
    const Case = Parse.Object.extend('Case');
    const query = new Parse.Query(Case);
    const caseRecord = await query.get(caseId, { useMasterKey: true });

    if (!caseRecord) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Case not found');
    }

    const oldValues = {
      title: caseRecord.get('title'),
      description: caseRecord.get('description'),
      priority: caseRecord.get('priority'),
      status: caseRecord.get('status'),
      assignedTo: caseRecord.get('assignedTo')
    };

    // Update case fields
    if (title) caseRecord.set('title', title);
    if (description) caseRecord.set('description', description);
    if (priority) caseRecord.set('priority', priority);
    if (status) caseRecord.set('status', status);
    if (assignedTo) caseRecord.set('assignedTo', assignedTo);

    caseRecord.set('updatedAt', new Date());
    caseRecord.set('updatedBy', user.id);

    await caseRecord.save(null, { useMasterKey: true });

    // Create case activity
    const CaseActivity = Parse.Object.extend('CaseActivity');
    const activity = new CaseActivity();
    activity.set('caseId', caseId);
    activity.set('action', 'updated');
    activity.set('userId', user.id);
    activity.set('userEmail', user.getEmail());
    activity.set('details', {
      oldValues,
      newValues: {
        title,
        description,
        priority,
        status,
        assignedTo
      }
    });
    activity.set('createdAt', new Date());
    await activity.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'CASE_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      caseId,
      changes: {
        title: title !== oldValues.title,
        description: description !== oldValues.description,
        priority: priority !== oldValues.priority,
        status: status !== oldValues.status,
        assignedTo: assignedTo !== oldValues.assignedTo
      }
    });
    await auditLog.save(null, { useMasterKey: true });

    return caseRecord.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Add comment to case
 */
Parse.Cloud.define('addCaseComment', async (request) => {
  const user = request.user;
  const { caseId, comment, isInternal } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!caseId || !comment) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Case ID and comment are required');
  }

  try {
    // Create case activity
    const CaseActivity = Parse.Object.extend('CaseActivity');
    const activity = new CaseActivity();
    activity.set('caseId', caseId);
    activity.set('action', 'comment');
    activity.set('userId', user.id);
    activity.set('userEmail', user.getEmail());
    activity.set('comment', comment);
    activity.set('isInternal', isInternal || false);
    activity.set('createdAt', new Date());
    await activity.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'CASE_COMMENT_ADDED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      caseId,
      isInternal
    });
    await auditLog.save(null, { useMasterKey: true });

    return activity.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Assign case to user
 */
Parse.Cloud.define('assignCase', async (request) => {
  const user = request.user;
  const { caseId, assignedTo } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!caseId || !assignedTo) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Case ID and assigned user ID are required');
  }

  try {
    const Case = Parse.Object.extend('Case');
    const query = new Parse.Query(Case);
    const caseRecord = await query.get(caseId, { useMasterKey: true });

    if (!caseRecord) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Case not found');
    }

    const previousAssignedTo = caseRecord.get('assignedTo');
    caseRecord.set('assignedTo', assignedTo);
    caseRecord.set('updatedAt', new Date());
    caseRecord.set('updatedBy', user.id);

    await caseRecord.save(null, { useMasterKey: true });

    // Create case activity
    const CaseActivity = Parse.Object.extend('CaseActivity');
    const activity = new CaseActivity();
    activity.set('caseId', caseId);
    activity.set('action', 'assigned');
    activity.set('userId', user.id);
    activity.set('userEmail', user.getEmail());
    activity.set('details', {
      previousAssignedTo,
      newAssignedTo: assignedTo
    });
    activity.set('createdAt', new Date());
    await activity.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'CASE_ASSIGNED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      caseId,
      previousAssignedTo,
      newAssignedTo: assignedTo
    });
    await auditLog.save(null, { useMasterKey: true });

    return caseRecord.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Close case
 */
Parse.Cloud.define('closeCase', async (request) => {
  const user = request.user;
  const { caseId, resolution, outcome } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!caseId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Case ID is required');
  }

  try {
    const Case = Parse.Object.extend('Case');
    const query = new Parse.Query(Case);
    const caseRecord = await query.get(caseId, { useMasterKey: true });

    if (!caseRecord) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Case not found');
    }

    caseRecord.set('status', 'closed');
    caseRecord.set('resolution', resolution);
    caseRecord.set('outcome', outcome);
    caseRecord.set('closedAt', new Date());
    caseRecord.set('closedBy', user.id);
    caseRecord.set('updatedAt', new Date());
    caseRecord.set('updatedBy', user.id);

    await caseRecord.save(null, { useMasterKey: true });

    // Create case activity
    const CaseActivity = Parse.Object.extend('CaseActivity');
    const activity = new CaseActivity();
    activity.set('caseId', caseId);
    activity.set('action', 'closed');
    activity.set('userId', user.id);
    activity.set('userEmail', user.getEmail());
    activity.set('details', {
      resolution,
      outcome
    });
    activity.set('createdAt', new Date());
    await activity.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'CASE_CLOSED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      caseId,
      resolution,
      outcome
    });
    await auditLog.save(null, { useMasterKey: true });

    return caseRecord.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get case statistics
 */
Parse.Cloud.define('getCaseStatistics', async (request) => {
  const user = request.user;
  const { startDate, endDate } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const Case = Parse.Object.extend('Case');
    const query = new Parse.Query(Case);

    if (startDate) {
      query.greaterThanOrEqualTo('createdAt', new Date(startDate));
    }

    if (endDate) {
      query.lessThanOrEqualTo('createdAt', new Date(endDate));
    }

    const results = await query.find({ useMasterKey: true });

    // Calculate statistics
    const stats = {
      total: results.length,
      byStatus: {},
      byPriority: {},
      byType: {},
      byAssignee: {},
      averageResolutionTime: 0
    };

    let totalResolutionTime = 0;
    let closedCasesCount = 0;

    for (const caseRecord of results) {
      // Count by status
      const status = caseRecord.get('status');
      stats.byStatus[status] = (stats.byStatus[status] || 0) + 1;

      // Count by priority
      const priority = caseRecord.get('priority');
      stats.byPriority[priority] = (stats.byPriority[priority] || 0) + 1;

      // Count by type
      const caseType = caseRecord.get('caseType');
      stats.byType[caseType] = (stats.byType[caseType] || 0) + 1;

      // Count by assignee
      const assignedTo = caseRecord.get('assignedTo');
      stats.byAssignee[assignedTo] = (stats.byAssignee[assignedTo] || 0) + 1;

      // Calculate resolution time for closed cases
      if (status === 'closed' && caseRecord.get('closedAt')) {
        const createdAt = new Date(caseRecord.get('createdAt'));
        const closedAt = new Date(caseRecord.get('closedAt'));
        const resolutionTime = closedAt - createdAt;
        totalResolutionTime += resolutionTime;
        closedCasesCount++;
      }
    }

    // Calculate average resolution time in hours
    if (closedCasesCount > 0) {
      stats.averageResolutionTime = Math.round(totalResolutionTime / closedCasesCount / (1000 * 60 * 60) * 100) / 100;
    }

    return stats;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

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
