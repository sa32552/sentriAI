const Parse = require('parse/node');
const axios = require('axios');
const config = require('../config/parse_config');

// Cloud Functions for Identity Verification Services

/**
 * Configure identity verification service
 */
Parse.Cloud.define('configureIdentityVerification', async (request) => {
  const user = request.user;
  const { serviceName, apiKey, apiEndpoint, verificationTypes } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to configure identity verification services');
  }

  if (!serviceName || !apiKey) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Service name and API key are required');
  }

  try {
    // Validate service name
    const validServices = ['Onfido', 'Jumio', 'Trulioo', 'IDnow', 'Veriff'];
    if (!validServices.includes(serviceName)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid service name');
    }

    // Create identity verification service record
    const IdentityVerificationService = Parse.Object.extend('IdentityVerificationService');
    const service = new IdentityVerificationService();

    service.set('serviceName', serviceName);
    service.set('apiKey', apiKey);
    if (apiEndpoint) {
      service.set('apiEndpoint', apiEndpoint);
    }
    service.set('verificationTypes', verificationTypes || ['document', 'biometric', 'liveness']);
    service.set('isActive', true);
    service.set('createdBy', user.id);
    service.set('createdAt', new Date());

    await service.save(null, { useMasterKey: true });

    // Test connection
    const testResult = await testIdentityVerificationService(service);

    if (!testResult.success) {
      throw new Parse.Error(Parse.Error.CONNECTION_FAILED, 'Failed to connect to identity verification service');
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'IDENTITY_VERIFICATION_SERVICE_CONFIGURED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      serviceId: service.id,
      serviceName,
      verificationTypes
    });
    await auditLog.save(null, { useMasterKey: true });

    return service.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Test identity verification service connection
 */
async function testIdentityVerificationService(service) {
  const serviceName = service.get('serviceName');
  const apiKey = service.get('apiKey');
  const apiEndpoint = service.get('apiEndpoint');

  try {
    // In a real implementation, this would call the actual service API
    // For now, we'll simulate the connection test
    console.log(`Testing connection to ${serviceName} identity verification service`);

    return {
      success: true,
      message: 'Connection successful'
    };
  } catch (error) {
    return {
      success: false,
      message: error.message
    };
  }
}

/**
 * Perform document verification
 */
Parse.Cloud.define('performDocumentVerification', async (request) => {
  const user = request.user;
  const { userId, documentType, frontImage, backImage, additionalData } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to perform document verification');
  }

  if (!documentType || !frontImage) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Document type and front image are required');
  }

  try {
    // Get identity verification service
    const IdentityVerificationService = Parse.Object.extend('IdentityVerificationService');
    const query = new Parse.Query(IdentityVerificationService);
    query.equalTo('isActive', true);
    query.limit(1);
    const service = await query.first({ useMasterKey: true });

    if (!service) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Identity verification service not configured');
    }

    // Perform document verification
    const verificationResult = await verifyDocument(service, {
      documentType,
      frontImage,
      backImage,
      additionalData
    });

    // Create verification record
    const DocumentVerification = Parse.Object.extend('DocumentVerification');
    const verification = new DocumentVerification();

    verification.set('userId', userId || user.id);
    verification.set('documentType', documentType);
    verification.set('verificationResult', verificationResult);
    verification.set('status', verificationResult.success ? 'verified' : 'failed');
    verification.set('verifiedAt', new Date());
    verification.set('verifiedBy', user.id);
    verification.set('serviceName', service.get('serviceName'));

    await verification.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'DOCUMENT_VERIFICATION_PERFORMED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      verificationId: verification.id,
      documentType,
      status: verification.get('status'),
      serviceName: service.get('serviceName')
    });
    await auditLog.save(null, { useMasterKey: true });

    return verification.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Verify document
 */
async function verifyDocument(service, documentData) {
  const serviceName = service.get('serviceName');
  const apiKey = service.get('apiKey');
  const apiEndpoint = service.get('apiEndpoint');

  try {
    // In a real implementation, this would call the actual service API
    // For now, we'll simulate the verification

    // Simulate verification result
    const verificationResult = {
      success: true,
      documentType: documentData.documentType,
      extractedData: {
        firstName: 'John',
        lastName: 'Doe',
        dateOfBirth: '1990-01-01',
        documentNumber: 'AB1234567',
        expiryDate: '2025-01-01',
        issuingCountry: 'FR'
      },
      authenticityScore: 95,
      confidence: 0.98,
      checks: {
        documentAuthenticity: 'pass',
        dataConsistency: 'pass',
        securityFeatures: 'pass',
        formatValidation: 'pass'
      },
      warnings: []
    };

    return verificationResult;
  } catch (error) {
    throw new Error(`Document verification failed: ${error.message}`);
  }
}

/**
 * Perform biometric verification
 */
Parse.Cloud.define('performBiometricVerification', async (request) => {
  const user = request.user;
  const { userId, biometricType, biometricData, referenceDocumentId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to perform biometric verification');
  }

  if (!biometricType || !biometricData) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Biometric type and data are required');
  }

  try {
    // Get identity verification service
    const IdentityVerificationService = Parse.Object.extend('IdentityVerificationService');
    const query = new Parse.Query(IdentityVerificationService);
    query.equalTo('isActive', true);
    query.limit(1);
    const service = await query.first({ useMasterKey: true });

    if (!service) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Identity verification service not configured');
    }

    // Perform biometric verification
    const verificationResult = await verifyBiometric(service, {
      biometricType,
      biometricData,
      referenceDocumentId
    });

    // Create verification record
    const BiometricVerification = Parse.Object.extend('BiometricVerification');
    const verification = new BiometricVerification();

    verification.set('userId', userId || user.id);
    verification.set('biometricType', biometricType);
    verification.set('verificationResult', verificationResult);
    verification.set('status', verificationResult.success ? 'verified' : 'failed');
    verification.set('verifiedAt', new Date());
    verification.set('verifiedBy', user.id);
    verification.set('serviceName', service.get('serviceName'));

    await verification.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'BIOMETRIC_VERIFICATION_PERFORMED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      verificationId: verification.id,
      biometricType,
      status: verification.get('status'),
      serviceName: service.get('serviceName')
    });
    await auditLog.save(null, { useMasterKey: true });

    return verification.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Verify biometric
 */
async function verifyBiometric(service, biometricData) {
  const serviceName = service.get('serviceName');
  const apiKey = service.get('apiKey');
  const apiEndpoint = service.get('apiEndpoint');

  try {
    // In a real implementation, this would call the actual service API
    // For now, we'll simulate the verification

    // Simulate verification result
    const verificationResult = {
      success: true,
      biometricType: biometricData.biometricType,
      matchScore: 0.97,
      confidence: 0.95,
      checks: {
        livenessDetection: 'pass',
        qualityCheck: 'pass',
        matchQuality: 'high'
      },
      warnings: []
    };

    return verificationResult;
  } catch (error) {
    throw new Error(`Biometric verification failed: ${error.message}`);
  }
}

/**
 * Perform liveness detection
 */
Parse.Cloud.define('performLivenessDetection', async (request) => {
  const user = request.user;
  const { userId, livenessData, challengeType } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to perform liveness detection');
  }

  if (!livenessData) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Liveness data is required');
  }

  try {
    // Get identity verification service
    const IdentityVerificationService = Parse.Object.extend('IdentityVerificationService');
    const query = new Parse.Query(IdentityVerificationService);
    query.equalTo('isActive', true);
    query.limit(1);
    const service = await query.first({ useMasterKey: true });

    if (!service) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Identity verification service not configured');
    }

    // Perform liveness detection
    const detectionResult = await detectLiveness(service, {
      livenessData,
      challengeType
    });

    // Create detection record
    const LivenessDetection = Parse.Object.extend('LivenessDetection');
    const detection = new LivenessDetection();

    detection.set('userId', userId || user.id);
    detection.set('detectionResult', detectionResult);
    detection.set('status', detectionResult.isLive ? 'live' : 'not_live');
    detection.set('detectedAt', new Date());
    detection.set('detectedBy', user.id);
    detection.set('serviceName', service.get('serviceName'));

    await detection.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'LIVENESS_DETECTION_PERFORMED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      detectionId: detection.id,
      status: detection.get('status'),
      serviceName: service.get('serviceName')
    });
    await auditLog.save(null, { useMasterKey: true });

    return detection.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Detect liveness
 */
async function detectLiveness(service, livenessData) {
  const serviceName = service.get('serviceName');
  const apiKey = service.get('apiKey');
  const apiEndpoint = service.get('apiEndpoint');

  try {
    // In a real implementation, this would call the actual service API
    // For now, we'll simulate the detection

    // Simulate detection result
    const detectionResult = {
      isLive: true,
      confidence: 0.96,
      checks: {
        faceMovement: 'pass',
        eyeBlink: 'pass',
        headRotation: 'pass',
        challengeResponse: 'pass'
      },
      warnings: []
    };

    return detectionResult;
  } catch (error) {
    throw new Error(`Liveness detection failed: ${error.message}`);
  }
}

/**
 * Get identity verification statistics
 */
Parse.Cloud.define('getIdentityVerificationStats', async (request) => {
  const user = request.user;
  const { startDate, endDate, serviceName } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view identity verification statistics');
  }

  try {
    const stats = {
      timestamp: new Date(),
      documentVerifications: await getDocumentVerificationStats(startDate, endDate, serviceName),
      biometricVerifications: await getBiometricVerificationStats(startDate, endDate, serviceName),
      livenessDetections: await getLivenessDetectionStats(startDate, endDate, serviceName)
    };

    return stats;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get document verification statistics
 */
async function getDocumentVerificationStats(startDate, endDate, serviceName) {
  const DocumentVerification = Parse.Object.extend('DocumentVerification');
  const query = new Parse.Query(DocumentVerification);

  if (startDate) {
    query.greaterThanOrEqualTo('verifiedAt', new Date(startDate));
  }

  if (endDate) {
    query.lessThanOrEqualTo('verifiedAt', new Date(endDate));
  }

  if (serviceName) {
    query.equalTo('serviceName', serviceName);
  }

  const results = await query.find({ useMasterKey: true });

  const stats = {
    total: results.length,
    verified: results.filter(r => r.get('status') === 'verified').length,
    failed: results.filter(r => r.get('status') === 'failed').length,
    byDocumentType: {},
    byServiceName: {}
  };

  for (const result of results) {
    const documentType = result.get('documentType');
    stats.byDocumentType[documentType] = (stats.byDocumentType[documentType] || 0) + 1;

    const service = result.get('serviceName');
    stats.byServiceName[service] = (stats.byServiceName[service] || 0) + 1;
  }

  return stats;
}

/**
 * Get biometric verification statistics
 */
async function getBiometricVerificationStats(startDate, endDate, serviceName) {
  const BiometricVerification = Parse.Object.extend('BiometricVerification');
  const query = new Parse.Query(BiometricVerification);

  if (startDate) {
    query.greaterThanOrEqualTo('verifiedAt', new Date(startDate));
  }

  if (endDate) {
    query.lessThanOrEqualTo('verifiedAt', new Date(endDate));
  }

  if (serviceName) {
    query.equalTo('serviceName', serviceName);
  }

  const results = await query.find({ useMasterKey: true });

  const stats = {
    total: results.length,
    verified: results.filter(r => r.get('status') === 'verified').length,
    failed: results.filter(r => r.get('status') === 'failed').length,
    byBiometricType: {},
    byServiceName: {}
  };

  for (const result of results) {
    const biometricType = result.get('biometricType');
    stats.byBiometricType[biometricType] = (stats.byBiometricType[biometricType] || 0) + 1;

    const service = result.get('serviceName');
    stats.byServiceName[service] = (stats.byServiceName[service] || 0) + 1;
  }

  return stats;
}

/**
 * Get liveness detection statistics
 */
async function getLivenessDetectionStats(startDate, endDate, serviceName) {
  const LivenessDetection = Parse.Object.extend('LivenessDetection');
  const query = new Parse.Query(LivenessDetection);

  if (startDate) {
    query.greaterThanOrEqualTo('detectedAt', new Date(startDate));
  }

  if (endDate) {
    query.lessThanOrEqualTo('detectedAt', new Date(endDate));
  }

  if (serviceName) {
    query.equalTo('serviceName', serviceName);
  }

  const results = await query.find({ useMasterKey: true });

  const stats = {
    total: results.length,
    live: results.filter(r => r.get('status') === 'live').length,
    notLive: results.filter(r => r.get('status') === 'not_live').length,
    byServiceName: {}
  };

  for (const result of results) {
    const service = result.get('serviceName');
    stats.byServiceName[service] = (stats.byServiceName[service] || 0) + 1;
  }

  return stats;
}
