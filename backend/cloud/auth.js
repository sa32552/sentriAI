const Parse = require('parse/node');

// Cloud Functions for Authentication

/**
 * Register a new user with enhanced validation
 */
Parse.Cloud.define('registerUser', async (request) => {
  const { email, username, password, firstName, lastName, company } = request.params;

  // Validate input
  if (!email || !username || !password) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Email, username and password are required');
  }

  // Check if user already exists
  const userQuery = new Parse.Query(Parse.User);
  userQuery.equalTo('email', email);
  const existingUser = await userQuery.first({ useMasterKey: true });

  if (existingUser) {
    throw new Parse.Error(Parse.Error.USERNAME_TAKEN, 'User with this email already exists');
  }

  // Create user
  const user = new Parse.User();
  user.set('username', username);
  user.set('email', email);
  user.set('password', password);

  if (firstName) user.set('firstName', firstName);
  if (lastName) user.set('lastName', lastName);
  if (company) user.set('company', company);

  // Set default role and settings
  user.set('role', 'analyst');
  user.set('autoBlockEnabled', false);
  user.set('riskThreshold', 70);
  user.set('emailAlerts', true);
  user.set('pushAlerts', true);
  user.set('alertFrequency', 'immediate');

  try {
    await user.signUp();

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'USER_REGISTERED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', email);
    auditLog.set('details', {
      username,
      firstName,
      lastName,
      company
    });
    await auditLog.save(null, { useMasterKey: true });

    return user.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Login with enhanced security
 */
Parse.Cloud.define('loginUser', async (request) => {
  const { email, password } = request.params;

  if (!email || !password) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Email and password are required');
  }

  try {
    const user = await Parse.User.logIn(email, password);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'USER_LOGIN');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', email);
    auditLog.set('details', {
      timestamp: new Date().toISOString(),
      userAgent: request.headers['user-agent']
    });
    await auditLog.save(null, { useMasterKey: true });

    return user.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, error.message);
  }
});

/**
 * Logout with audit logging
 */
Parse.Cloud.define('logoutUser', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'No user session found');
  }

  try {
    await Parse.User.logOut();

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'USER_LOGOUT');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      timestamp: new Date().toISOString()
    });
    await auditLog.save(null, { useMasterKey: true });

    return { success: true };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update user settings
 */
Parse.Cloud.define('updateUserSettings', async (request) => {
  const user = request.user;
  const { autoBlockEnabled, riskThreshold, emailAlerts, pushAlerts, alertFrequency } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'No user session found');
  }

  try {
    if (autoBlockEnabled !== undefined) user.set('autoBlockEnabled', autoBlockEnabled);
    if (riskThreshold !== undefined) user.set('riskThreshold', riskThreshold);
    if (emailAlerts !== undefined) user.set('emailAlerts', emailAlerts);
    if (pushAlerts !== undefined) user.set('pushAlerts', pushAlerts);
    if (alertFrequency !== undefined) user.set('alertFrequency', alertFrequency);

    await user.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'USER_SETTINGS_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      autoBlockEnabled,
      riskThreshold,
      emailAlerts,
      pushAlerts,
      alertFrequency
    });
    await auditLog.save(null, { useMasterKey: true });

    return user.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Change user password
 */
Parse.Cloud.define('changePassword', async (request) => {
  const user = request.user;
  const { currentPassword, newPassword } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'No user session found');
  }

  if (!currentPassword || !newPassword) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Current and new password are required');
  }

  try {
    // Verify current password
    const verifiedUser = await Parse.User.logIn(user.getEmail(), currentPassword);

    if (!verifiedUser) {
      throw new Parse.Error(Parse.Error.INVALID_CREDENTIALS, 'Current password is incorrect');
    }

    // Update password
    user.set('password', newPassword);
    await user.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'PASSWORD_CHANGED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      timestamp: new Date().toISOString()
    });
    await auditLog.save(null, { useMasterKey: true });

    return { success: true };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

module.exports = {
  registerUser: Parse.Cloud.define('registerUser'),
  loginUser: Parse.Cloud.define('loginUser'),
  logoutUser: Parse.Cloud.define('logoutUser'),
  updateUserSettings: Parse.Cloud.define('updateUserSettings'),
  changePassword: Parse.Cloud.define('changePassword')
};
