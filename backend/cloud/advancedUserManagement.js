const Parse = require('parse/node');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const config = require('../config/parse_config');

// Cloud Functions for Advanced User Management

/**
 * Create user with advanced settings
 */
Parse.Cloud.define('createAdvancedUser', async (request) => {
  const user = request.user;
  const { 
    email, 
    username, 
    password, 
    firstName, 
    lastName, 
    company,
    role,
    department,
    permissions,
    mfaEnabled,
    notificationPreferences
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create users');
  }

  if (!email || !username || !password) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Email, username and password are required');
  }

  try {
    // Check if user already exists
    const userQuery = new Parse.Query(Parse.User);
    userQuery.equalTo('email', email);
    const existingUser = await userQuery.first({ useMasterKey: true });

    if (existingUser) {
      throw new Parse.Error(Parse.Error.USERNAME_TAKEN, 'User with this email already exists');
    }

    // Create user
    const newUser = new Parse.User();
    newUser.set('username', username);
    newUser.set('email', email);
    newUser.set('password', password);
    newUser.set('firstName', firstName);
    newUser.set('lastName', lastName);
    newUser.set('company', company);
    newUser.set('department', department);
    newUser.set('role', role || 'analyst');
    newUser.set('permissions', permissions || []);
    newUser.set('mfaEnabled', mfaEnabled || false);
    newUser.set('notificationPreferences', notificationPreferences || {
      email: true,
      sms: false,
      push: true
    });
    newUser.set('status', 'active');
    newUser.set('createdAt', new Date());
    newUser.set('createdBy', user.id);

    await newUser.signUp(null, { useMasterKey: true });

    // Assign role if specified
    if (role) {
      await assignRoleToUser(user, newUser, role);
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'ADVANCED_USER_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      newUserEmail: email,
      role,
      department
    });
    await auditLog.save(null, { useMasterKey: true });

    return newUser.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Assign role to user
 */
async function assignRoleToUser(adminUser, targetUser, roleName) {
  try {
    const Role = Parse.Object.extend('Role');
    const roleQuery = new Parse.Query(Role);
    roleQuery.equalTo('name', roleName);
    const role = await roleQuery.first({ useMasterKey: true });

    if (!role) {
      // Create role if it doesn't exist
      const newRole = new Role();
      newRole.set('name', roleName);
      newRole.set('createdBy', adminUser.id);
      await newRole.save(null, { useMasterKey: true });

      newRole.getUsers().add(targetUser);
      await newRole.save(null, { useMasterKey: true });
    } else {
      role.getUsers().add(targetUser);
      await role.save(null, { useMasterKey: true });
    }
  } catch (error) {
    console.error('Error assigning role to user:', error);
  }
}

/**
 * Get users with advanced filters
 */
Parse.Cloud.define('getAdvancedUsers', async (request) => {
  const user = request.user;
  const { 
    role, 
    department, 
    status, 
    company, 
    search,
    limit = 50, 
    skip = 0 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view users');
  }

  try {
    const userQuery = new Parse.Query(Parse.User);

    if (role) {
      userQuery.equalTo('role', role);
    }

    if (department) {
      userQuery.equalTo('department', department);
    }

    if (status) {
      userQuery.equalTo('status', status);
    }

    if (company) {
      userQuery.equalTo('company', company);
    }

    if (search) {
      userQuery.matches('email', search, 'i');
    }

    userQuery.descending('createdAt');
    userQuery.limit(limit);
    userQuery.skip(skip);

    const results = await userQuery.find({ useMasterKey: true });
    return results.map(u => {
      const userData = u.toJSON();
      // Remove sensitive fields
      delete userData.password;
      delete userData.mfaSecret;
      return userData;
    });
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update user advanced settings
 */
Parse.Cloud.define('updateUserAdvancedSettings', async (request) => {
  const user = request.user;
  const { targetUserId, role, department, permissions, status, notificationPreferences } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update user settings');
  }

  if (!targetUserId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Target user ID is required');
  }

  try {
    const userQuery = new Parse.Query(Parse.User);
    const targetUser = await userQuery.get(targetUserId, { useMasterKey: true });

    if (!targetUser) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'User not found');
    }

    const oldValues = {
      role: targetUser.get('role'),
      department: targetUser.get('department'),
      permissions: targetUser.get('permissions'),
      status: targetUser.get('status'),
      notificationPreferences: targetUser.get('notificationPreferences')
    };

    // Update user fields
    if (role) {
      targetUser.set('role', role);
      await assignRoleToUser(user, targetUser, role);
    }

    if (department) {
      targetUser.set('department', department);
    }

    if (permissions) {
      targetUser.set('permissions', permissions);
    }

    if (status) {
      targetUser.set('status', status);
    }

    if (notificationPreferences) {
      targetUser.set('notificationPreferences', notificationPreferences);
    }

    targetUser.set('updatedAt', new Date());
    targetUser.set('updatedBy', user.id);

    await targetUser.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'USER_ADVANCED_SETTINGS_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      targetUserId,
      targetUserEmail: targetUser.getEmail(),
      changes: {
        role: role !== oldValues.role,
        department: department !== oldValues.department,
        permissions: permissions !== oldValues.permissions,
        status: status !== oldValues.status,
        notificationPreferences: notificationPreferences !== oldValues.notificationPreferences
      }
    });
    await auditLog.save(null, { useMasterKey: true });

    return targetUser.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Deactivate user
 */
Parse.Cloud.define('deactivateUser', async (request) => {
  const user = request.user;
  const { targetUserId, reason } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to deactivate users');
  }

  if (!targetUserId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Target user ID is required');
  }

  try {
    const userQuery = new Parse.Query(Parse.User);
    const targetUser = await userQuery.get(targetUserId, { useMasterKey: true });

    if (!targetUser) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'User not found');
    }

    // Prevent deactivation of own account
    if (targetUser.id === user.id) {
      throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'Cannot deactivate your own account');
    }

    targetUser.set('status', 'deactivated');
    targetUser.set('deactivatedAt', new Date());
    targetUser.set('deactivatedBy', user.id);
    targetUser.set('deactivationReason', reason);
    targetUser.set('updatedAt', new Date());

    await targetUser.save(null, { useMasterKey: true });

    // Revoke all active sessions
    await revokeUserSessions(targetUser);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'USER_DEACTIVATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      targetUserId,
      targetUserEmail: targetUser.getEmail(),
      reason
    });
    await auditLog.save(null, { useMasterKey: true });

    return { success: true };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Revoke user sessions
 */
async function revokeUserSessions(targetUser) {
  try {
    // In a real implementation, this would revoke all active sessions
    // for the user across all devices
    console.log(`Revoking sessions for user: ${targetUser.getEmail()}`);
  } catch (error) {
    console.error('Error revoking user sessions:', error);
  }
}

/**
 * Reactivate user
 */
Parse.Cloud.define('reactivateUser', async (request) => {
  const user = request.user;
  const { targetUserId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to reactivate users');
  }

  if (!targetUserId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Target user ID is required');
  }

  try {
    const userQuery = new Parse.Query(Parse.User);
    const targetUser = await userQuery.get(targetUserId, { useMasterKey: true });

    if (!targetUser) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'User not found');
    }

    targetUser.set('status', 'active');
    targetUser.set('reactivatedAt', new Date());
    targetUser.set('reactivatedBy', user.id);
    targetUser.set('updatedAt', new Date());

    await targetUser.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'USER_REACTIVATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      targetUserId,
      targetUserEmail: targetUser.getEmail()
    });
    await auditLog.save(null, { useMasterKey: true });

    return { success: true };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get user activity log
 */
Parse.Cloud.define('getUserActivityLog', async (request) => {
  const user = request.user;
  const { targetUserId, startDate, endDate, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role or is requesting their own activity
  const adminRole = await checkUserRole(user, 'admin');
  const isOwnActivity = !targetUserId || targetUserId === user.id;

  if (!adminRole && !isOwnActivity) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view user activity');
  }

  try {
    const AuditLog = Parse.Object.extend('AuditLog');
    const query = new Parse.Query(AuditLog);

    query.equalTo('userId', targetUserId || user.id);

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
    return results.map(log => log.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get user statistics
 */
Parse.Cloud.define('getUserStatistics', async (request) => {
  const user = request.user;
  const { targetUserId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role or is requesting their own statistics
  const adminRole = await checkUserRole(user, 'admin');
  const isOwnStats = !targetUserId || targetUserId === user.id;

  if (!adminRole && !isOwnStats) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view user statistics');
  }

  try {
    const userId = targetUserId || user.id;

    // Get user's transaction statistics
    const Transaction = Parse.Object.extend('Transaction');
    const transactionQuery = new Parse.Query(Transaction);
    transactionQuery.equalTo('userId', userId);
    const transactionCount = await transactionQuery.count({ useMasterKey: true });

    // Get user's alert statistics
    const Alert = Parse.Object.extend('Alert');
    const alertQuery = new Parse.Query(Alert);
    alertQuery.equalTo('userId', userId);
    const alertCount = await alertQuery.count({ useMasterKey: true });

    // Get user's case statistics
    const Case = Parse.Object.extend('Case');
    const caseQuery = new Parse.Query(Case);
    caseQuery.equalTo('assignedTo', userId);
    const caseCount = await caseQuery.count({ useMasterKey: true });

    // Get user's activity statistics
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditQuery = new Parse.Query(AuditLog);
    auditQuery.equalTo('userId', userId);
    const activityCount = await auditQuery.count({ useMasterKey: true });

    return {
      userId,
      transactionCount,
      alertCount,
      caseCount,
      activityCount,
      calculatedAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});
