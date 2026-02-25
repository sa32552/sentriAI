const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Granular Permissions Management

/**
 * Create permission
 */
Parse.Cloud.define('createPermission', async (request) => {
  const user = request.user;
  const { 
    name, 
    description, 
    resource, 
    action, 
    conditions 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create permissions');
  }

  if (!name || !resource || !action) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Name, resource and action are required');
  }

  try {
    // Validate resource and action
    const validResources = ['transactions', 'alerts', 'cases', 'users', 'reports', 'settings', 'compliance', 'aml', 'kyc'];
    const validActions = ['read', 'write', 'delete', 'approve', 'reject', 'export', 'import'];

    if (!validResources.includes(resource)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid resource');
    }

    if (!validActions.includes(action)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid action');
    }

    // Create permission record
    const Permission = Parse.Object.extend('Permission');
    const permission = new Permission();

    permission.set('name', name);
    permission.set('description', description || '');
    permission.set('resource', resource);
    permission.set('action', action);
    if (conditions) {
      permission.set('conditions', conditions);
    }
    permission.set('isActive', true);
    permission.set('createdBy', user.id);
    permission.set('createdAt', new Date());

    await permission.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'PERMISSION_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      permissionId: permission.id,
      name,
      resource,
      action
    });
    await auditLog.save(null, { useMasterKey: true });

    return permission.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get all permissions
 */
Parse.Cloud.define('getPermissions', async (request) => {
  const user = request.user;
  const { resource, action, isActive, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view permissions');
  }

  try {
    const Permission = Parse.Object.extend('Permission');
    const query = new Parse.Query(Permission);

    if (resource) {
      query.equalTo('resource', resource);
    }

    if (action) {
      query.equalTo('action', action);
    }

    if (isActive !== undefined) {
      query.equalTo('isActive', isActive);
    }

    query.descending('createdAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(p => p.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update permission
 */
Parse.Cloud.define('updatePermission', async (request) => {
  const user = request.user;
  const { permissionId, name, description, resource, action, conditions, isActive } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update permissions');
  }

  if (!permissionId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Permission ID is required');
  }

  try {
    const Permission = Parse.Object.extend('Permission');
    const query = new Parse.Query(Permission);
    const permission = await query.get(permissionId, { useMasterKey: true });

    if (!permission) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Permission not found');
    }

    const oldValues = {
      name: permission.get('name'),
      description: permission.get('description'),
      resource: permission.get('resource'),
      action: permission.get('action'),
      conditions: permission.get('conditions'),
      isActive: permission.get('isActive')
    };

    // Update permission fields
    if (name) permission.set('name', name);
    if (description !== undefined) permission.set('description', description);
    if (resource) permission.set('resource', resource);
    if (action) permission.set('action', action);
    if (conditions !== undefined) permission.set('conditions', conditions);
    if (isActive !== undefined) permission.set('isActive', isActive);

    permission.set('updatedBy', user.id);
    permission.set('updatedAt', new Date());

    await permission.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'PERMISSION_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      permissionId,
      name: permission.get('name'),
      changes: {
        name: name !== oldValues.name,
        description: description !== oldValues.description,
        resource: resource !== oldValues.resource,
        action: action !== oldValues.action,
        conditions: conditions !== oldValues.conditions,
        isActive: isActive !== oldValues.isActive
      }
    });
    await auditLog.save(null, { useMasterKey: true });

    return permission.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Delete permission
 */
Parse.Cloud.define('deletePermission', async (request) => {
  const user = request.user;
  const { permissionId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to delete permissions');
  }

  if (!permissionId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Permission ID is required');
  }

  try {
    const Permission = Parse.Object.extend('Permission');
    const query = new Parse.Query(Permission);
    const permission = await query.get(permissionId, { useMasterKey: true });

    if (!permission) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Permission not found');
    }

    await permission.destroy({ useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'PERMISSION_DELETED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      permissionId,
      name: permission.get('name'),
      resource: permission.get('resource'),
      action: permission.get('action')
    });
    await auditLog.save(null, { useMasterKey: true });

    return { success: true };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Assign permission to user
 */
Parse.Cloud.define('assignPermissionToUser', async (request) => {
  const user = request.user;
  const { permissionId, targetUserId, conditions } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to assign permissions');
  }

  if (!permissionId || !targetUserId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Permission ID and target user ID are required');
  }

  try {
    const Permission = Parse.Object.extend('Permission');
    const permissionQuery = new Parse.Query(Permission);
    const permission = await permissionQuery.get(permissionId, { useMasterKey: true });

    if (!permission) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Permission not found');
    }

    const userQuery = new Parse.Query(Parse.User);
    const targetUser = await userQuery.get(targetUserId, { useMasterKey: true });

    if (!targetUser) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'User not found');
    }

    // Create user permission record
    const UserPermission = Parse.Object.extend('UserPermission');
    const userPermission = new UserPermission();

    userPermission.set('userId', targetUserId);
    userPermission.set('permissionId', permissionId);
    if (conditions) {
      userPermission.set('conditions', conditions);
    }
    userPermission.set('assignedBy', user.id);
    userPermission.set('assignedAt', new Date());

    await userPermission.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'PERMISSION_ASSIGNED_TO_USER');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      permissionId,
      permissionName: permission.get('name'),
      targetUserId,
      targetUserEmail: targetUser.getEmail()
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      success: true,
      message: 'Permission assigned successfully'
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Revoke permission from user
 */
Parse.Cloud.define('revokePermissionFromUser', async (request) => {
  const user = request.user;
  const { permissionId, targetUserId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to revoke permissions');
  }

  if (!permissionId || !targetUserId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Permission ID and target user ID are required');
  }

  try {
    const UserPermission = Parse.Object.extend('UserPermission');
    const query = new Parse.Query(UserPermission);
    query.equalTo('userId', targetUserId);
    query.equalTo('permissionId', permissionId);
    const userPermission = await query.first({ useMasterKey: true });

    if (!userPermission) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'User permission not found');
    }

    await userPermission.destroy({ useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'PERMISSION_REVOKED_FROM_USER');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      permissionId,
      targetUserId
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      success: true,
      message: 'Permission revoked successfully'
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get user permissions
 */
Parse.Cloud.define('getUserPermissions', async (request) => {
  const user = request.user;
  const { targetUserId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role or is requesting their own permissions
  const adminRole = await checkUserRole(user, 'admin');
  const isOwnPermissions = !targetUserId || targetUserId === user.id;

  if (!adminRole && !isOwnPermissions) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view user permissions');
  }

  try {
    const userId = targetUserId || user.id;

    const UserPermission = Parse.Object.extend('UserPermission');
    const query = new Parse.Query(UserPermission);
    query.equalTo('userId', userId);

    const userPermissions = await query.find({ useMasterKey: true });

    // Get permission details
    const permissions = [];
    for (const userPermission of userPermissions) {
      const Permission = Parse.Object.extend('Permission');
      const permissionQuery = new Parse.Query(Permission);
      const permission = await permissionQuery.get(userPermission.get('permissionId'), { useMasterKey: true });

      if (permission) {
        permissions.push({
          ...permission.toJSON(),
          assignedAt: userPermission.get('assignedAt'),
          conditions: userPermission.get('conditions')
        });
      }
    }

    return {
      userId,
      permissions
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Check user permission
 */
Parse.Cloud.define('checkUserPermission', async (request) => {
  const user = request.user;
  const { resource, action } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!resource || !action) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Resource and action are required');
  }

  try {
    // Get user's permissions
    const UserPermission = Parse.Object.extend('UserPermission');
    const query = new Parse.Query(UserPermission);
    query.equalTo('userId', user.id);
    const userPermissions = await query.find({ useMasterKey: true });

    // Check if user has permission for resource and action
    const permissionIds = userPermissions.map(up => up.get('permissionId'));

    const Permission = Parse.Object.extend('Permission');
    const permissionQuery = new Parse.Query(Permission);
    permissionQuery.containedIn('objectId', permissionIds);
    permissionQuery.equalTo('resource', resource);
    permissionQuery.equalTo('action', action);
    permissionQuery.equalTo('isActive', true);
    const permissions = await permissionQuery.find({ useMasterKey: true });

    const hasPermission = permissions.length > 0;

    return {
      hasPermission,
      resource,
      action
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Create permission group
 */
Parse.Cloud.define('createPermissionGroup', async (request) => {
  const user = request.user;
  const { 
    name, 
    description, 
    permissions,
    isActive 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create permission groups');
  }

  if (!name || !permissions || permissions.length === 0) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Name and permissions are required');
  }

  try {
    // Validate permissions
    const Permission = Parse.Object.extend('Permission');
    const permissionQuery = new Parse.Query(Permission);
    permissionQuery.containedIn('objectId', permissions);
    const validPermissions = await permissionQuery.find({ useMasterKey: true });

    if (validPermissions.length !== permissions.length) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'One or more permissions are invalid');
    }

    // Create permission group record
    const PermissionGroup = Parse.Object.extend('PermissionGroup');
    const permissionGroup = new PermissionGroup();

    permissionGroup.set('name', name);
    permissionGroup.set('description', description || '');
    permissionGroup.set('permissions', permissions);
    permissionGroup.set('isActive', isActive !== undefined ? isActive : true);
    permissionGroup.set('createdBy', user.id);
    permissionGroup.set('createdAt', new Date());

    await permissionGroup.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'PERMISSION_GROUP_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      permissionGroupId: permissionGroup.id,
      name,
      permissionsCount: permissions.length
    });
    await auditLog.save(null, { useMasterKey: true });

    return permissionGroup.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Assign permission group to user
 */
Parse.Cloud.define('assignPermissionGroupToUser', async (request) => {
  const user = request.user;
  const { permissionGroupId, targetUserId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to assign permission groups');
  }

  if (!permissionGroupId || !targetUserId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Permission group ID and target user ID are required');
  }

  try {
    const PermissionGroup = Parse.Object.extend('PermissionGroup');
    const groupQuery = new Parse.Query(PermissionGroup);
    const permissionGroup = await groupQuery.get(permissionGroupId, { useMasterKey: true });

    if (!permissionGroup) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Permission group not found');
    }

    const userQuery = new Parse.Query(Parse.User);
    const targetUser = await userQuery.get(targetUserId, { useMasterKey: true });

    if (!targetUser) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'User not found');
    }

    // Get permissions from group
    const permissions = permissionGroup.get('permissions');

    // Assign all permissions to user
    for (const permissionId of permissions) {
      const UserPermission = Parse.Object.extend('UserPermission');
      const userPermissionQuery = new Parse.Query(UserPermission);
      userPermissionQuery.equalTo('userId', targetUserId);
      userPermissionQuery.equalTo('permissionId', permissionId);
      const existingUserPermission = await userPermissionQuery.first({ useMasterKey: true });

      if (!existingUserPermission) {
        const userPermission = new UserPermission();
        userPermission.set('userId', targetUserId);
        userPermission.set('permissionId', permissionId);
        userPermission.set('assignedBy', user.id);
        userPermission.set('assignedAt', new Date());
        await userPermission.save(null, { useMasterKey: true });
      }
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'PERMISSION_GROUP_ASSIGNED_TO_USER');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      permissionGroupId,
      permissionGroupName: permissionGroup.get('name'),
      targetUserId,
      targetUserEmail: targetUser.getEmail(),
      permissionsCount: permissions.length
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      success: true,
      message: 'Permission group assigned successfully'
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});
