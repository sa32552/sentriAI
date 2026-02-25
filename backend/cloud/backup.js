const Parse = require('parse/node');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('../config/parse_config');

// Cloud Functions for Backup and Recovery

/**
 * Create backup
 */
Parse.Cloud.define('createBackup', async (request) => {
  const user = request.user;
  const { backupType, description, includeSensitiveData } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create backups');
  }

  if (!backupType) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Backup type is required');
  }

  try {
    // Validate backup type
    const validBackupTypes = ['full', 'incremental', 'differential'];
    if (!validBackupTypes.includes(backupType)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid backup type');
    }

    // Create backup record
    const Backup = Parse.Object.extend('Backup');
    const backup = new Backup();

    backup.set('backupType', backupType);
    backup.set('description', description || '');
    backup.set('includeSensitiveData', includeSensitiveData || false);
    backup.set('status', 'in_progress');
    backup.set('createdBy', user.id);
    backup.set('createdAt', new Date());

    await backup.save(null, { useMasterKey: true });

    // Start backup process
    await startBackupProcess(backup, user);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'BACKUP_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      backupId: backup.id,
      backupType,
      includeSensitiveData
    });
    await auditLog.save(null, { useMasterKey: true });

    return backup.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Start backup process
 */
async function startBackupProcess(backup, user) {
  try {
    const backupType = backup.get('backupType');
    const includeSensitiveData = backup.get('includeSensitiveData');

    // Create backup data
    const backupData = {
      timestamp: new Date(),
      backupType,
      includeSensitiveData,
      data: {}
    };

    // Backup different data based on type
    switch (backupType) {
      case 'full':
        backupData.data = await createFullBackup(includeSensitiveData);
        break;
      case 'incremental':
        backupData.data = await createIncrementalBackup(backup, includeSensitiveData);
        break;
      case 'differential':
        backupData.data = await createDifferentialBackup(backup, includeSensitiveData);
        break;
    }

    // Calculate checksum
    const dataString = JSON.stringify(backupData);
    const checksum = crypto.createHash('sha256').update(dataString).digest('hex');

    // Update backup record
    backup.set('status', 'completed');
    backup.set('checksum', checksum);
    backup.set('dataSize', dataString.length);
    backup.set('completedAt', new Date());
    backup.set('data', backupData);
    await backup.save(null, { useMasterKey: true });

    // Store backup file (in production, this would be stored in secure storage)
    await storeBackupFile(backup.id, dataString);

  } catch (error) {
    // Update backup record with error
    backup.set('status', 'failed');
    backup.set('error', error.message);
    backup.set('failedAt', new Date());
    await backup.save(null, { useMasterKey: true });

    throw error;
  }
}

/**
 * Create full backup
 */
async function createFullBackup(includeSensitiveData) {
  const backupData = {
    users: [],
    transactions: [],
    alerts: [],
    cases: [],
    amlRules: [],
    kycVerifications: [],
    sanctionsChecks: [],
    pepChecks: [],
    auditLogs: []
  };

  // Backup users
  const userQuery = new Parse.Query(Parse.User);
  const users = await userQuery.find({ useMasterKey: true });
  backupData.users = users.map(u => {
    const userData = u.toJSON();
    if (!includeSensitiveData) {
      delete userData.password;
      delete userData.email;
      delete userData.mfaSecret;
    }
    return userData;
  });

  // Backup transactions
  const Transaction = Parse.Object.extend('Transaction');
  const transactionQuery = new Parse.Query(Transaction);
  const transactions = await transactionQuery.find({ useMasterKey: true });
  backupData.transactions = transactions.map(t => t.toJSON());

  // Backup alerts
  const Alert = Parse.Object.extend('Alert');
  const alertQuery = new Parse.Query(Alert);
  const alerts = await alertQuery.find({ useMasterKey: true });
  backupData.alerts = alerts.map(a => a.toJSON());

  // Backup cases
  const Case = Parse.Object.extend('Case');
  const caseQuery = new Parse.Query(Case);
  const cases = await caseQuery.find({ useMasterKey: true });
  backupData.cases = cases.map(c => c.toJSON());

  // Backup AML rules
  const AMLRule = Parse.Object.extend('AMLRule');
  const ruleQuery = new Parse.Query(AMLRule);
  const rules = await ruleQuery.find({ useMasterKey: true });
  backupData.amlRules = rules.map(r => r.toJSON());

  // Backup KYC verifications
  const KYCVerification = Parse.Object.extend('KYCVerification');
  const kycQuery = new Parse.Query(KYCVerification);
  const kycVerifications = await kycQuery.find({ useMasterKey: true });
  backupData.kycVerifications = kycVerifications.map(k => {
    const kycData = k.toJSON();
    if (!includeSensitiveData) {
      delete kycData.idDocumentFront;
      delete kycData.idDocumentBack;
      delete kycData.selfie;
    }
    return kycData;
  });

  // Backup sanctions checks
  const SanctionsCheck = Parse.Object.extend('SanctionsCheck');
  const sanctionsQuery = new Parse.Query(SanctionsCheck);
  const sanctionsChecks = await sanctionsQuery.find({ useMasterKey: true });
  backupData.sanctionsChecks = sanctionsChecks.map(s => s.toJSON());

  // Backup PEP checks
  const PEPCheck = Parse.Object.extend('PEPCheck');
  const pepQuery = new Parse.Query(PEPCheck);
  const pepChecks = await pepQuery.find({ useMasterKey: true });
  backupData.pepChecks = pepChecks.map(p => p.toJSON());

  // Backup audit logs
  const AuditLog = Parse.Object.extend('AuditLog');
  const auditQuery = new Parse.Query(AuditLog);
  const auditLogs = await auditQuery.find({ useMasterKey: true });
  backupData.auditLogs = auditLogs.map(a => a.toJSON());

  return backupData;
}

/**
 * Create incremental backup
 */
async function createIncrementalBackup(backup, includeSensitiveData) {
  // Get last backup
  const Backup = Parse.Object.extend('Backup');
  const lastBackupQuery = new Parse.Query(Backup);
  lastBackupQuery.descending('createdAt');
  lastBackupQuery.limit(1);
  const lastBackup = await lastBackupQuery.first({ useMasterKey: true });

  if (!lastBackup) {
    // If no previous backup, create full backup
    return await createFullBackup(includeSensitiveData);
  }

  const lastBackupDate = lastBackup.get('createdAt');
  const backupData = {
    since: lastBackupDate,
    users: [],
    transactions: [],
    alerts: [],
    cases: [],
    amlRules: [],
    kycVerifications: [],
    sanctionsChecks: [],
    pepChecks: [],
    auditLogs: []
  };

  // Backup users created or modified since last backup
  const userQuery = new Parse.Query(Parse.User);
  userQuery.greaterThanOrEqualTo('updatedAt', lastBackupDate);
  const users = await userQuery.find({ useMasterKey: true });
  backupData.users = users.map(u => {
    const userData = u.toJSON();
    if (!includeSensitiveData) {
      delete userData.password;
      delete userData.email;
      delete userData.mfaSecret;
    }
    return userData;
  });

  // Backup transactions created since last backup
  const Transaction = Parse.Object.extend('Transaction');
  const transactionQuery = new Parse.Query(Transaction);
  transactionQuery.greaterThanOrEqualTo('createdAt', lastBackupDate);
  const transactions = await transactionQuery.find({ useMasterKey: true });
  backupData.transactions = transactions.map(t => t.toJSON());

  // Backup alerts created since last backup
  const Alert = Parse.Object.extend('Alert');
  const alertQuery = new Parse.Query(Alert);
  alertQuery.greaterThanOrEqualTo('createdAt', lastBackupDate);
  const alerts = await alertQuery.find({ useMasterKey: true });
  backupData.alerts = alerts.map(a => a.toJSON());

  // Backup cases created or modified since last backup
  const Case = Parse.Object.extend('Case');
  const caseQuery = new Parse.Query(Case);
  caseQuery.greaterThanOrEqualTo('updatedAt', lastBackupDate);
  const cases = await caseQuery.find({ useMasterKey: true });
  backupData.cases = cases.map(c => c.toJSON());

  // Backup AML rules created or modified since last backup
  const AMLRule = Parse.Object.extend('AMLRule');
  const ruleQuery = new Parse.Query(AMLRule);
  ruleQuery.greaterThanOrEqualTo('updatedAt', lastBackupDate);
  const rules = await ruleQuery.find({ useMasterKey: true });
  backupData.amlRules = rules.map(r => r.toJSON());

  // Backup KYC verifications created since last backup
  const KYCVerification = Parse.Object.extend('KYCVerification');
  const kycQuery = new Parse.Query(KYCVerification);
  kycQuery.greaterThanOrEqualTo('createdAt', lastBackupDate);
  const kycVerifications = await kycQuery.find({ useMasterKey: true });
  backupData.kycVerifications = kycVerifications.map(k => {
    const kycData = k.toJSON();
    if (!includeSensitiveData) {
      delete kycData.idDocumentFront;
      delete kycData.idDocumentBack;
      delete kycData.selfie;
    }
    return kycData;
  });

  // Backup sanctions checks created since last backup
  const SanctionsCheck = Parse.Object.extend('SanctionsCheck');
  const sanctionsQuery = new Parse.Query(SanctionsCheck);
  sanctionsQuery.greaterThanOrEqualTo('createdAt', lastBackupDate);
  const sanctionsChecks = await sanctionsQuery.find({ useMasterKey: true });
  backupData.sanctionsChecks = sanctionsChecks.map(s => s.toJSON());

  // Backup PEP checks created since last backup
  const PEPCheck = Parse.Object.extend('PEPCheck');
  const pepQuery = new Parse.Query(PEPCheck);
  pepQuery.greaterThanOrEqualTo('createdAt', lastBackupDate);
  const pepChecks = await pepQuery.find({ useMasterKey: true });
  backupData.pepChecks = pepChecks.map(p => p.toJSON());

  // Backup audit logs created since last backup
  const AuditLog = Parse.Object.extend('AuditLog');
  const auditQuery = new Parse.Query(AuditLog);
  auditQuery.greaterThanOrEqualTo('createdAt', lastBackupDate);
  const auditLogs = await auditQuery.find({ useMasterKey: true });
  backupData.auditLogs = auditLogs.map(a => a.toJSON());

  return backupData;
}

/**
 * Create differential backup
 */
async function createDifferentialBackup(backup, includeSensitiveData) {
  // Get last full backup
  const Backup = Parse.Object.extend('Backup');
  const lastFullBackupQuery = new Parse.Query(Backup);
  lastFullBackupQuery.equalTo('backupType', 'full');
  lastFullBackupQuery.descending('createdAt');
  lastFullBackupQuery.limit(1);
  const lastFullBackup = await lastFullBackupQuery.first({ useMasterKey: true });

  if (!lastFullBackup) {
    // If no previous full backup, create full backup
    return await createFullBackup(includeSensitiveData);
  }

  const lastFullBackupDate = lastFullBackup.get('createdAt');
  const backupData = {
    since: lastFullBackupDate,
    users: [],
    transactions: [],
    alerts: [],
    cases: [],
    amlRules: [],
    kycVerifications: [],
    sanctionsChecks: [],
    pepChecks: [],
    auditLogs: []
  };

  // Backup users created or modified since last full backup
  const userQuery = new Parse.Query(Parse.User);
  userQuery.greaterThanOrEqualTo('updatedAt', lastFullBackupDate);
  const users = await userQuery.find({ useMasterKey: true });
  backupData.users = users.map(u => {
    const userData = u.toJSON();
    if (!includeSensitiveData) {
      delete userData.password;
      delete userData.email;
      delete userData.mfaSecret;
    }
    return userData;
  });

  // Backup transactions created since last full backup
  const Transaction = Parse.Object.extend('Transaction');
  const transactionQuery = new Parse.Query(Transaction);
  transactionQuery.greaterThanOrEqualTo('createdAt', lastFullBackupDate);
  const transactions = await transactionQuery.find({ useMasterKey: true });
  backupData.transactions = transactions.map(t => t.toJSON());

  // Backup alerts created since last full backup
  const Alert = Parse.Object.extend('Alert');
  const alertQuery = new Parse.Query(Alert);
  alertQuery.greaterThanOrEqualTo('createdAt', lastFullBackupDate);
  const alerts = await alertQuery.find({ useMasterKey: true });
  backupData.alerts = alerts.map(a => a.toJSON());

  // Backup cases created or modified since last full backup
  const Case = Parse.Object.extend('Case');
  const caseQuery = new Parse.Query(Case);
  caseQuery.greaterThanOrEqualTo('updatedAt', lastFullBackupDate);
  const cases = await caseQuery.find({ useMasterKey: true });
  backupData.cases = cases.map(c => c.toJSON());

  // Backup AML rules created or modified since last full backup
  const AMLRule = Parse.Object.extend('AMLRule');
  const ruleQuery = new Parse.Query(AMLRule);
  ruleQuery.greaterThanOrEqualTo('updatedAt', lastFullBackupDate);
  const rules = await ruleQuery.find({ useMasterKey: true });
  backupData.amlRules = rules.map(r => r.toJSON());

  // Backup KYC verifications created since last full backup
  const KYCVerification = Parse.Object.extend('KYCVerification');
  const kycQuery = new Parse.Query(KYCVerification);
  kycQuery.greaterThanOrEqualTo('createdAt', lastFullBackupDate);
  const kycVerifications = await kycQuery.find({ useMasterKey: true });
  backupData.kycVerifications = kycVerifications.map(k => {
    const kycData = k.toJSON();
    if (!includeSensitiveData) {
      delete kycData.idDocumentFront;
      delete kycData.idDocumentBack;
      delete kycData.selfie;
    }
    return kycData;
  });

  // Backup sanctions checks created since last full backup
  const SanctionsCheck = Parse.Object.extend('SanctionsCheck');
  const sanctionsQuery = new Parse.Query(SanctionsCheck);
  sanctionsQuery.greaterThanOrEqualTo('createdAt', lastFullBackupDate);
  const sanctionsChecks = await sanctionsQuery.find({ useMasterKey: true });
  backupData.sanctionsChecks = sanctionsChecks.map(s => s.toJSON());

  // Backup PEP checks created since last full backup
  const PEPCheck = Parse.Object.extend('PEPCheck');
  const pepQuery = new Parse.Query(PEPCheck);
  pepQuery.greaterThanOrEqualTo('createdAt', lastFullBackupDate);
  const pepChecks = await pepQuery.find({ useMasterKey: true });
  backupData.pepChecks = pepChecks.map(p => p.toJSON());

  // Backup audit logs created since last full backup
  const AuditLog = Parse.Object.extend('AuditLog');
  const auditQuery = new Parse.Query(AuditLog);
  auditQuery.greaterThanOrEqualTo('createdAt', lastFullBackupDate);
  const auditLogs = await auditQuery.find({ useMasterKey: true });
  backupData.auditLogs = auditLogs.map(a => a.toJSON());

  return backupData;
}

/**
 * Store backup file
 */
async function storeBackupFile(backupId, data) {
  // In production, this would store the backup in secure cloud storage
  // For now, we'll just log that the backup was stored
  console.log(`Backup ${backupId} stored successfully`);
}

/**
 * Restore from backup
 */
Parse.Cloud.define('restoreBackup', async (request) => {
  const user = request.user;
  const { backupId, restoreOptions } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to restore backups');
  }

  if (!backupId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Backup ID is required');
  }

  try {
    // Get backup record
    const Backup = Parse.Object.extend('Backup');
    const query = new Parse.Query(Backup);
    const backup = await query.get(backupId, { useMasterKey: true });

    if (!backup) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Backup not found');
    }

    if (backup.get('status') !== 'completed') {
      throw new Parse.Error(Parse.Error.INVALID_OPERATION, 'Backup is not completed');
    }

    // Verify backup integrity
    const backupData = backup.get('data');
    const dataString = JSON.stringify(backupData);
    const calculatedChecksum = crypto.createHash('sha256').update(dataString).digest('hex');

    if (calculatedChecksum !== backup.get('checksum')) {
      throw new Parse.Error(Parse.Error.INVALID_OPERATION, 'Backup integrity check failed');
    }

    // Create restore record
    const Restore = Parse.Object.extend('Restore');
    const restore = new Restore();

    restore.set('backupId', backupId);
    restore.set('status', 'in_progress');
    restore.set('createdBy', user.id);
    restore.set('createdAt', new Date());
    restore.set('restoreOptions', restoreOptions || {});

    await restore.save(null, { useMasterKey: true });

    // Start restore process
    await startRestoreProcess(backup, restore, user, restoreOptions);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'BACKUP_RESTORED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      backupId,
      restoreId: restore.id,
      restoreOptions
    });
    await auditLog.save(null, { useMasterKey: true });

    return restore.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Start restore process
 */
async function startRestoreProcess(backup, restore, user, restoreOptions) {
  try {
    const backupData = backup.get('data');
    const options = restoreOptions || {};

    // Restore data based on options
    if (options.restoreUsers !== false) {
      await restoreUsers(backupData.users);
    }

    if (options.restoreTransactions !== false) {
      await restoreTransactions(backupData.transactions);
    }

    if (options.restoreAlerts !== false) {
      await restoreAlerts(backupData.alerts);
    }

    if (options.restoreCases !== false) {
      await restoreCases(backupData.cases);
    }

    if (options.restoreAMLRules !== false) {
      await restoreAMLRules(backupData.amlRules);
    }

    if (options.restoreKYCVerifications !== false) {
      await restoreKYCVerifications(backupData.kycVerifications);
    }

    if (options.restoreSanctionsChecks !== false) {
      await restoreSanctionsChecks(backupData.sanctionsChecks);
    }

    if (options.restorePEPChecks !== false) {
      await restorePEPChecks(backupData.pepChecks);
    }

    if (options.restoreAuditLogs !== false) {
      await restoreAuditLogs(backupData.auditLogs);
    }

    // Update restore record
    restore.set('status', 'completed');
    restore.set('completedAt', new Date());
    await restore.save(null, { useMasterKey: true });

  } catch (error) {
    // Update restore record with error
    restore.set('status', 'failed');
    restore.set('error', error.message);
    restore.set('failedAt', new Date());
    await restore.save(null, { useMasterKey: true });

    throw error;
  }
}

/**
 * Restore users
 */
async function restoreUsers(users) {
  for (const userData of users) {
    const userQuery = new Parse.Query(Parse.User);
    userQuery.equalTo('objectId', userData.objectId);
    const existingUser = await userQuery.first({ useMasterKey: true });

    if (existingUser) {
      // Update existing user
      Object.keys(userData).forEach(key => {
        if (key !== 'objectId' && key !== 'password') {
          existingUser.set(key, userData[key]);
        }
      });
      await existingUser.save(null, { useMasterKey: true });
    } else {
      // Create new user
      const newUser = new Parse.User();
      Object.keys(userData).forEach(key => {
        if (key !== 'objectId' && key !== 'password') {
          newUser.set(key, userData[key]);
        }
      });
      await newUser.save(null, { useMasterKey: true });
    }
  }
}

/**
 * Restore transactions
 */
async function restoreTransactions(transactions) {
  const Transaction = Parse.Object.extend('Transaction');

  for (const transactionData of transactions) {
    const query = new Parse.Query(Transaction);
    query.equalTo('objectId', transactionData.objectId);
    const existingTransaction = await query.first({ useMasterKey: true });

    if (existingTransaction) {
      // Update existing transaction
      Object.keys(transactionData).forEach(key => {
        if (key !== 'objectId') {
          existingTransaction.set(key, transactionData[key]);
        }
      });
      await existingTransaction.save(null, { useMasterKey: true });
    } else {
      // Create new transaction
      const newTransaction = new Transaction();
      Object.keys(transactionData).forEach(key => {
        if (key !== 'objectId') {
          newTransaction.set(key, transactionData[key]);
        }
      });
      await newTransaction.save(null, { useMasterKey: true });
    }
  }
}

/**
 * Restore alerts
 */
async function restoreAlerts(alerts) {
  const Alert = Parse.Object.extend('Alert');

  for (const alertData of alerts) {
    const query = new Parse.Query(Alert);
    query.equalTo('objectId', alertData.objectId);
    const existingAlert = await query.first({ useMasterKey: true });

    if (existingAlert) {
      // Update existing alert
      Object.keys(alertData).forEach(key => {
        if (key !== 'objectId') {
          existingAlert.set(key, alertData[key]);
        }
      });
      await existingAlert.save(null, { useMasterKey: true });
    } else {
      // Create new alert
      const newAlert = new Alert();
      Object.keys(alertData).forEach(key => {
        if (key !== 'objectId') {
          newAlert.set(key, alertData[key]);
        }
      });
      await newAlert.save(null, { useMasterKey: true });
    }
  }
}

/**
 * Restore cases
 */
async function restoreCases(cases) {
  const Case = Parse.Object.extend('Case');

  for (const caseData of cases) {
    const query = new Parse.Query(Case);
    query.equalTo('objectId', caseData.objectId);
    const existingCase = await query.first({ useMasterKey: true });

    if (existingCase) {
      // Update existing case
      Object.keys(caseData).forEach(key => {
        if (key !== 'objectId') {
          existingCase.set(key, caseData[key]);
        }
      });
      await existingCase.save(null, { useMasterKey: true });
    } else {
      // Create new case
      const newCase = new Case();
      Object.keys(caseData).forEach(key => {
        if (key !== 'objectId') {
          newCase.set(key, caseData[key]);
        }
      });
      await newCase.save(null, { useMasterKey: true });
    }
  }
}

/**
 * Restore AML rules
 */
async function restoreAMLRules(rules) {
  const AMLRule = Parse.Object.extend('AMLRule');

  for (const ruleData of rules) {
    const query = new Parse.Query(AMLRule);
    query.equalTo('objectId', ruleData.objectId);
    const existingRule = await query.first({ useMasterKey: true });

    if (existingRule) {
      // Update existing rule
      Object.keys(ruleData).forEach(key => {
        if (key !== 'objectId') {
          existingRule.set(key, ruleData[key]);
        }
      });
      await existingRule.save(null, { useMasterKey: true });
    } else {
      // Create new rule
      const newRule = new AMLRule();
      Object.keys(ruleData).forEach(key => {
        if (key !== 'objectId') {
          newRule.set(key, ruleData[key]);
        }
      });
      await newRule.save(null, { useMasterKey: true });
    }
  }
}

/**
 * Restore KYC verifications
 */
async function restoreKYCVerifications(verifications) {
  const KYCVerification = Parse.Object.extend('KYCVerification');

  for (const verificationData of verifications) {
    const query = new Parse.Query(KYCVerification);
    query.equalTo('objectId', verificationData.objectId);
    const existingVerification = await query.first({ useMasterKey: true });

    if (existingVerification) {
      // Update existing verification
      Object.keys(verificationData).forEach(key => {
        if (key !== 'objectId') {
          existingVerification.set(key, verificationData[key]);
        }
      });
      await existingVerification.save(null, { useMasterKey: true });
    } else {
      // Create new verification
      const newVerification = new KYCVerification();
      Object.keys(verificationData).forEach(key => {
        if (key !== 'objectId') {
          newVerification.set(key, verificationData[key]);
        }
      });
      await newVerification.save(null, { useMasterKey: true });
    }
  }
}

/**
 * Restore sanctions checks
 */
async function restoreSanctionsChecks(checks) {
  const SanctionsCheck = Parse.Object.extend('SanctionsCheck');

  for (const checkData of checks) {
    const query = new Parse.Query(SanctionsCheck);
    query.equalTo('objectId', checkData.objectId);
    const existingCheck = await query.first({ useMasterKey: true });

    if (existingCheck) {
      // Update existing check
      Object.keys(checkData).forEach(key => {
        if (key !== 'objectId') {
          existingCheck.set(key, checkData[key]);
        }
      });
      await existingCheck.save(null, { useMasterKey: true });
    } else {
      // Create new check
      const newCheck = new SanctionsCheck();
      Object.keys(checkData).forEach(key => {
        if (key !== 'objectId') {
          newCheck.set(key, checkData[key]);
        }
      });
      await newCheck.save(null, { useMasterKey: true });
    }
  }
}

/**
 * Restore PEP checks
 */
async function restorePEPChecks(checks) {
  const PEPCheck = Parse.Object.extend('PEPCheck');

  for (const checkData of checks) {
    const query = new Parse.Query(PEPCheck);
    query.equalTo('objectId', checkData.objectId);
    const existingCheck = await query.first({ useMasterKey: true });

    if (existingCheck) {
      // Update existing check
      Object.keys(checkData).forEach(key => {
        if (key !== 'objectId') {
          existingCheck.set(key, checkData[key]);
        }
      });
      await existingCheck.save(null, { useMasterKey: true });
    } else {
      // Create new check
      const newCheck = new PEPCheck();
      Object.keys(checkData).forEach(key => {
        if (key !== 'objectId') {
          newCheck.set(key, checkData[key]);
        }
      });
      await newCheck.save(null, { useMasterKey: true });
    }
  }
}

/**
 * Restore audit logs
 */
async function restoreAuditLogs(logs) {
  const AuditLog = Parse.Object.extend('AuditLog');

  for (const logData of logs) {
    const query = new Parse.Query(AuditLog);
    query.equalTo('objectId', logData.objectId);
    const existingLog = await query.first({ useMasterKey: true });

    if (existingLog) {
      // Update existing log
      Object.keys(logData).forEach(key => {
        if (key !== 'objectId') {
          existingLog.set(key, logData[key]);
        }
      });
      await existingLog.save(null, { useMasterKey: true });
    } else {
      // Create new log
      const newLog = new AuditLog();
      Object.keys(logData).forEach(key => {
        if (key !== 'objectId') {
          newLog.set(key, logData[key]);
        }
      });
      await newLog.save(null, { useMasterKey: true });
    }
  }
}

/**
 * Get all backups
 */
Parse.Cloud.define('getBackups', async (request) => {
  const user = request.user;
  const { backupType, status, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view backups');
  }

  try {
    const Backup = Parse.Object.extend('Backup');
    const query = new Parse.Query(Backup);

    if (backupType) {
      query.equalTo('backupType', backupType);
    }

    if (status) {
      query.equalTo('status', status);
    }

    query.descending('createdAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(b => b.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Check user role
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
