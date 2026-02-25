const Parse = require('parse/node');
const crypto = require('crypto');
const config = require('../config/parse_config');

// Cloud Functions for Data Encryption

/**
 * Encrypt sensitive data
 */
Parse.Cloud.define('encryptSensitiveData', async (request) => {
  const user = request.user;
  const { data, encryptionKey, algorithm } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to encrypt sensitive data');
  }

  if (!data) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Data to encrypt is required');
  }

  try {
    // Get or generate encryption key
    const key = encryptionKey || await getEncryptionKey();

    // Encrypt data
    const encryptedData = encryptData(data, key, algorithm || 'aes-256-gcm');

    // Create encryption record
    const EncryptionRecord = Parse.Object.extend('EncryptionRecord');
    const record = new EncryptionRecord();

    record.set('data', encryptedData.encrypted);
    record.set('iv', encryptedData.iv);
    record.set('authTag', encryptedData.authTag);
    record.set('algorithm', encryptedData.algorithm);
    record.set('keyId', encryptedData.keyId);
    record.set('encryptedBy', user.id);
    record.set('encryptedAt', new Date());

    await record.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SENSITIVE_DATA_ENCRYPTED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      recordId: record.id,
      algorithm: encryptedData.algorithm,
      keyId: encryptedData.keyId
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      recordId: record.id,
      encryptedData: encryptedData.encrypted,
      algorithm: encryptedData.algorithm,
      keyId: encryptedData.keyId
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Encrypt data
 */
function encryptData(data, key, algorithm) {
  try {
    const algorithmConfig = getAlgorithmConfig(algorithm);
    const iv = crypto.randomBytes(algorithmConfig.ivLength);
    const cipher = crypto.createCipheriv(algorithm, key, iv);

    let encrypted = cipher.update(JSON.stringify(data), 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const authTag = cipher.getAuthTag();

    return {
      encrypted,
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex'),
      algorithm,
      keyId: generateKeyId(key),
      ivLength: algorithmConfig.ivLength
    };
  } catch (error) {
    throw new Error(`Encryption failed: ${error.message}`);
  }
}

/**
 * Decrypt sensitive data
 */
Parse.Cloud.define('decryptSensitiveData', async (request) => {
  const user = request.user;
  const { recordId, encryptionKey } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to decrypt sensitive data');
  }

  if (!recordId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Record ID is required');
  }

  try {
    // Get encryption record
    const EncryptionRecord = Parse.Object.extend('EncryptionRecord');
    const query = new Parse.Query(EncryptionRecord);
    const record = await query.get(recordId, { useMasterKey: true });

    if (!record) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Encryption record not found');
    }

    // Get or retrieve encryption key
    const key = encryptionKey || await getEncryptionKey(record.get('keyId'));

    // Decrypt data
    const decryptedData = decryptData(
      record.get('data'),
      record.get('iv'),
      record.get('authTag'),
      record.get('algorithm'),
      key
    );

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SENSITIVE_DATA_DECRYPTED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      recordId,
      algorithm: record.get('algorithm'),
      keyId: record.get('keyId')
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      recordId,
      decryptedData: JSON.parse(decryptedData),
      algorithm: record.get('algorithm'),
      decryptedAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Decrypt data
 */
function decryptData(encryptedData, iv, authTag, algorithm, key) {
  try {
    const algorithmConfig = getAlgorithmConfig(algorithm);
    const decipher = crypto.createDecipheriv(algorithm, key, Buffer.from(iv, 'hex'));
    decipher.setAuthTag(Buffer.from(authTag, 'hex'));

    let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  } catch (error) {
    throw new Error(`Decryption failed: ${error.message}`);
  }
}

/**
 * Get encryption key
 */
async function getEncryptionKey(keyId = null) {
  try {
    // In a real implementation, this would retrieve the encryption key
    // from a secure key management system (KMS)
    // For now, we'll use a default key

    if (keyId) {
      // Retrieve specific key from KMS
      return await retrieveKeyFromKMS(keyId);
    } else {
      // Generate or retrieve default key
      return await getDefaultEncryptionKey();
    }
  } catch (error) {
    throw new Error(`Failed to get encryption key: ${error.message}`);
  }
}

/**
 * Generate key ID
 */
function generateKeyId(key) {
  return crypto.createHash('sha256').update(key).digest('hex').substring(0, 16);
}

/**
 * Get algorithm configuration
 */
function getAlgorithmConfig(algorithm) {
  const configs = {
    'aes-256-gcm': {
      keyLength: 32,
      ivLength: 16,
      authTagLength: 16
    },
    'aes-256-cbc': {
      keyLength: 32,
      ivLength: 16,
      authTagLength: 0
    },
    'aes-128-gcm': {
      keyLength: 16,
      ivLength: 12,
      authTagLength: 16
    }
  };

  return configs[algorithm] || configs['aes-256-gcm'];
}

/**
 * Retrieve key from KMS
 */
async function retrieveKeyFromKMS(keyId) {
  // In a real implementation, this would retrieve the key from a KMS
  // such as AWS KMS, Azure Key Vault, or HashiCorp Vault
  // For now, we'll return a mock key

  const mockKey = crypto.randomBytes(32).toString('hex');
  return Buffer.from(mockKey, 'hex');
}

/**
 * Get default encryption key
 */
async function getDefaultEncryptionKey() {
  // In a real implementation, this would retrieve the default key
  // from a secure key management system
  // For now, we'll return a mock key

  const defaultKey = crypto.randomBytes(32).toString('hex');
  return Buffer.from(defaultKey, 'hex');
}

/**
 * Rotate encryption key
 */
Parse.Cloud.define('rotateEncryptionKey', async (request) => {
  const user = request.user;
  const { keyId, newKey } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to rotate encryption keys');
  }

  try {
    // Get old key
    const oldKey = await getEncryptionKey(keyId);

    // Generate or use new key
    const key = newKey || crypto.randomBytes(32).toString('hex');

    // Update key in KMS
    await updateKeyInKMS(keyId, key);

    // Re-encrypt all data encrypted with old key
    const EncryptionRecord = Parse.Object.extend('EncryptionRecord');
    const query = new Parse.Query(EncryptionRecord);
    query.equalTo('keyId', keyId);
    const records = await query.find({ useMasterKey: true });

    for (const record of records) {
      // Decrypt with old key
      const decryptedData = decryptData(
        record.get('data'),
        record.get('iv'),
        record.get('authTag'),
        record.get('algorithm'),
        oldKey
      );

      // Encrypt with new key
      const encryptedData = encryptData(JSON.parse(decryptedData), Buffer.from(key, 'hex'), record.get('algorithm'));

      // Update record
      record.set('data', encryptedData.encrypted);
      record.set('iv', encryptedData.iv);
      record.set('authTag', encryptedData.authTag);
      record.set('keyId', generateKeyId(key));
      record.set('rotatedAt', new Date());
      record.set('rotatedBy', user.id);

      await record.save(null, { useMasterKey: true });
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'ENCRYPTION_KEY_ROTATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      keyId,
      recordsRotated: records.length
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      success: true,
      keyId,
      recordsRotated: records.length,
      rotatedAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update key in KMS
 */
async function updateKeyInKMS(keyId, key) {
  // In a real implementation, this would update the key in a KMS
  // such as AWS KMS, Azure Key Vault, or HashiCorp Vault
  // For now, we'll simulate the update

  console.log(`Updating key ${keyId} in KMS`);
}

/**
 * Get encryption statistics
 */
Parse.Cloud.define('getEncryptionStats', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view encryption statistics');
  }

  try {
    const EncryptionRecord = Parse.Object.extend('EncryptionRecord');
    const query = new Parse.Query(EncryptionRecord);

    const records = await query.find({ useMasterKey: true });

    // Calculate statistics
    const algorithmCounts = {};
    const keyCounts = {};

    for (const record of records) {
      const algorithm = record.get('algorithm');
      const keyId = record.get('keyId');

      algorithmCounts[algorithm] = (algorithmCounts[algorithm] || 0) + 1;
      keyCounts[keyId] = (keyCounts[keyId] || 0) + 1;
    }

    return {
      totalRecords: records.length,
      algorithmCounts,
      keyCounts,
      lastRotation: records.length > 0 ? 
        records.sort((a, b) => new Date(b.get('rotatedAt')) - new Date(a.get('rotatedAt')))[0]?.get('rotatedAt') : 
        null,
      generatedAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});
