const Parse = require('parse/node');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const config = require('../config/parse_config');

// Cloud Functions for Advanced Security

/**
 * Enable multi-factor authentication for user
 */
Parse.Cloud.define('enableMFA', async (request) => {
  const user = request.user;
  const { method } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!method) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'MFA method is required');
  }

  try {
    // Validate MFA method
    const validMethods = ['totp', 'sms', 'email'];
    if (!validMethods.includes(method)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid MFA method');
    }

    // Generate MFA secret
    const secret = crypto.randomBytes(32).toString('hex');

    // Update user with MFA settings
    user.set('mfaEnabled', true);
    user.set('mfaMethod', method);
    user.set('mfaSecret', secret);
    user.set('mfaEnabledAt', new Date());

    await user.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'MFA_ENABLED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      method
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      success: true,
      method,
      secret // In production, this should be sent via secure channel
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Verify MFA code
 */
Parse.Cloud.define('verifyMFA', async (request) => {
  const user = request.user;
  const { code } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!code) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'MFA code is required');
  }

  try {
    // Check if MFA is enabled for user
    if (!user.get('mfaEnabled')) {
      throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'MFA is not enabled for this user');
    }

    // Verify MFA code
    const isValid = await verifyMFACode(user, code);

    if (!isValid) {
      throw new Parse.Error(Parse.Error.INVALID_CREDENTIALS, 'Invalid MFA code');
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'MFA_VERIFIED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    await auditLog.save(null, { useMasterKey: true });

    return {
      success: true,
      message: 'MFA verified successfully'
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Verify MFA code
 */
async function verifyMFACode(user, code) {
  const mfaMethod = user.get('mfaMethod');
  const mfaSecret = user.get('mfaSecret');

  switch (mfaMethod) {
    case 'totp':
      return verifyTOTPCode(mfaSecret, code);
    case 'sms':
    case 'email':
      return verifyOTPCode(user, code);
    default:
      return false;
  }
}

/**
 * Verify TOTP code
 */
function verifyTOTPCode(secret, code) {
  // In a real implementation, this would use a TOTP library
  // For now, we'll simulate verification
  const expectedCode = generateTOTPCode(secret);
  return code === expectedCode;
}

/**
 * Generate TOTP code
 */
function generateTOTPCode(secret) {
  // In a real implementation, this would use a TOTP library
  // For now, we'll generate a simple code
  const timestamp = Math.floor(Date.now() / 30000); // 30-second intervals
  const hash = crypto.createHmac('sha256', secret).update(timestamp.toString()).digest('hex');
  return hash.substring(0, 6);
}

/**
 * Verify OTP code
 */
async function verifyOTPCode(user, code) {
  // Get stored OTP
  const storedOTP = user.get('storedOTP');
  const otpExpiry = user.get('otpExpiry');

  if (!storedOTP || !otpExpiry) {
    return false;
  }

  // Check if OTP has expired
  if (new Date() > new Date(otpExpiry)) {
    return false;
  }

  // Verify OTP
  const isValid = await bcrypt.compare(code, storedOTP);

  if (isValid) {
    // Clear used OTP
    user.set('storedOTP', null);
    user.set('otpExpiry', null);
    await user.save(null, { useMasterKey: true });
  }

  return isValid;
}

/**
 * Generate OTP code
 */
async function generateOTPCode(user) {
  const code = Math.random().toString(36).substring(2, 8).toUpperCase();
  const hashedCode = await bcrypt.hash(code, 10);
  const expiry = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

  user.set('storedOTP', hashedCode);
  user.set('otpExpiry', expiry);
  await user.save(null, { useMasterKey: true });

  return code;
}

/**
 * Create role
 */
Parse.Cloud.define('createRole', async (request) => {
  const user = request.user;
  const { name, description, permissions } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create roles');
  }

  if (!name) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Role name is required');
  }

  try {
    // Create role
    const Role = Parse.Object.extend('Role');
    const roleACL = new Parse.ACL();
    roleACL.setPublicReadAccess(true);

    const role = new Role();
    role.set('name', name);
    role.setACL(roleACL);

    if (description) {
      role.set('description', description);
    }

    if (permissions) {
      role.set('permissions', permissions);
    }

    role.set('createdBy', user.id);
    role.set('createdAt', new Date());

    await role.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'ROLE_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      roleName: name,
      description,
      permissions
    });
    await auditLog.save(null, { useMasterKey: true });

    return role.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Assign role to user
 */
Parse.Cloud.define('assignRoleToUser', async (request) => {
  const user = request.user;
  const { roleName, targetUserId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to assign roles');
  }

  if (!roleName || !targetUserId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Role name and user ID are required');
  }

  try {
    // Get role
    const Role = Parse.Object.extend('Role');
    const roleQuery = new Parse.Query(Role);
    roleQuery.equalTo('name', roleName);
    const role = await roleQuery.first({ useMasterKey: true });

    if (!role) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Role not found');
    }

    // Get user
    const userQuery = new Parse.Query(Parse.User);
    const targetUser = await userQuery.get(targetUserId, { useMasterKey: true });

    if (!targetUser) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'User not found');
    }

    // Add user to role
    role.getUsers().add(targetUser);
    await role.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'ROLE_ASSIGNED_TO_USER');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      roleName,
      targetUserId,
      targetUserEmail: targetUser.getEmail()
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      success: true,
      message: 'Role assigned successfully'
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Remove role from user
 */
Parse.Cloud.define('removeRoleFromUser', async (request) => {
  const user = request.user;
  const { roleName, targetUserId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to remove roles');
  }

  if (!roleName || !targetUserId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Role name and user ID are required');
  }

  try {
    // Get role
    const Role = Parse.Object.extend('Role');
    const roleQuery = new Parse.Query(Role);
    roleQuery.equalTo('name', roleName);
    const role = await roleQuery.first({ useMasterKey: true });

    if (!role) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Role not found');
    }

    // Get user
    const userQuery = new Parse.Query(Parse.User);
    const targetUser = await userQuery.get(targetUserId, { useMasterKey: true });

    if (!targetUser) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'User not found');
    }

    // Remove user from role
    role.getUsers().remove(targetUser);
    await role.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'ROLE_REMOVED_FROM_USER');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      roleName,
      targetUserId,
      targetUserEmail: targetUser.getEmail()
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      success: true,
      message: 'Role removed successfully'
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get user roles
 */
Parse.Cloud.define('getUserRoles', async (request) => {
  const user = request.user;
  const { targetUserId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role or is requesting their own roles
  const adminRole = await checkUserRole(user, 'admin');
  const isOwnRoles = !targetUserId || targetUserId === user.id;

  if (!adminRole && !isOwnRoles) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view roles');
  }

  try {
    const userId = targetUserId || user.id;

    // Get user
    const userQuery = new Parse.Query(Parse.User);
    const targetUser = await userQuery.get(userId, { useMasterKey: true });

    if (!targetUser) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'User not found');
    }

    // Get user roles
    const Role = Parse.Object.extend('Role');
    const roleQuery = new Parse.Query(Role);
    const usersRelation = roleQuery.relation('users');
    const usersQuery = usersRelation.query();
    usersQuery.equalTo('objectId', userId);

    const roles = await roleQuery.find({ useMasterKey: true });

    return roles.map(role => ({
      id: role.id,
      name: role.get('name'),
      description: role.get('description'),
      permissions: role.get('permissions')
    }));
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Encrypt sensitive data
 */
Parse.Cloud.define('encryptData', async (request) => {
  const user = request.user;
  const { data, key } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!data || !key) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Data and key are required');
  }

  try {
    const algorithm = 'aes-256-cbc';
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(algorithm, Buffer.from(key, 'hex'), iv);

    let encrypted = cipher.update(JSON.stringify(data), 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const result = {
      encrypted,
      iv: iv.toString('hex'),
      algorithm
    };

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'DATA_ENCRYPTED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      dataSize: JSON.stringify(data).length,
      algorithm
    });
    await auditLog.save(null, { useMasterKey: true });

    return result;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Decrypt sensitive data
 */
Parse.Cloud.define('decryptData', async (request) => {
  const user = request.user;
  const { encrypted, iv, key } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!encrypted || !iv || !key) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Encrypted data, IV and key are required');
  }

  try {
    const algorithm = 'aes-256-cbc';
    const decipher = crypto.createDecipheriv(
      algorithm,
      Buffer.from(key, 'hex'),
      Buffer.from(iv, 'hex')
    );

    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    const data = JSON.parse(decrypted);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'DATA_DECRYPTED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      dataSize: decrypted.length,
      algorithm
    });
    await auditLog.save(null, { useMasterKey: true });

    return data;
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

module.exports = {
  checkUserRole
};
