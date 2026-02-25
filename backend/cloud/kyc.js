const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for KYC (Know Your Customer)

/**
 * Submit KYC verification for a user
 */
Parse.Cloud.define('submitKYCVerification', async (request) => {
  const user = request.user;
  const { 
    firstName, 
    lastName, 
    dateOfBirth, 
    nationality, 
    address, 
    idDocumentType, 
    idDocumentNumber, 
    idDocumentExpiry,
    idDocumentFront,
    idDocumentBack,
    selfie
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Validate required fields
  if (!firstName || !lastName || !dateOfBirth || !nationality || !address || 
      !idDocumentType || !idDocumentNumber || !idDocumentExpiry) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'All required fields must be provided');
  }

  try {
    // Create KYC verification record
    const KYCVerification = Parse.Object.extend('KYCVerification');
    const kycVerification = new KYCVerification();

    kycVerification.set('userId', user.id);
    kycVerification.set('firstName', firstName);
    kycVerification.set('lastName', lastName);
    kycVerification.set('dateOfBirth', new Date(dateOfBirth));
    kycVerification.set('nationality', nationality);
    kycVerification.set('address', address);
    kycVerification.set('idDocumentType', idDocumentType);
    kycVerification.set('idDocumentNumber', idDocumentNumber);
    kycVerification.set('idDocumentExpiry', new Date(idDocumentExpiry));

    if (idDocumentFront) {
      kycVerification.set('idDocumentFront', idDocumentFront);
    }

    if (idDocumentBack) {
      kycVerification.set('idDocumentBack', idDocumentBack);
    }

    if (selfie) {
      kycVerification.set('selfie', selfie);
    }

    kycVerification.set('status', 'pending');
    kycVerification.set('submittedAt', new Date());
    kycVerification.set('submittedBy', user.id);

    await kycVerification.save(null, { useMasterKey: true });

    // Update user's KYC status
    user.set('kycStatus', 'pending');
    user.set('kycSubmittedAt', new Date());
    await user.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'KYC_VERIFICATION_SUBMITTED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      firstName,
      lastName,
      nationality,
      idDocumentType
    });
    await auditLog.save(null, { useMasterKey: true });

    return kycVerification.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Review KYC verification (admin only)
 */
Parse.Cloud.define('reviewKYCVerification', async (request) => {
  const user = request.user;
  const { verificationId, status, notes } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to review KYC');
  }

  if (!verificationId || !status) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Verification ID and status are required');
  }

  if (!['approved', 'rejected'].includes(status)) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid status');
  }

  try {
    const KYCVerification = Parse.Object.extend('KYCVerification');
    const query = new Parse.Query(KYCVerification);
    const verification = await query.get(verificationId, { useMasterKey: true });

    if (!verification) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'KYC verification not found');
    }

    verification.set('status', status);
    verification.set('reviewedAt', new Date());
    verification.set('reviewedBy', user.id);

    if (notes) {
      verification.set('notes', notes);
    }

    await verification.save(null, { useMasterKey: true });

    // Update user's KYC status
    const userQuery = new Parse.Query(Parse.User);
    const kycUser = await userQuery.get(verification.get('userId'), { useMasterKey: true });

    if (kycUser) {
      kycUser.set('kycStatus', status);
      kycUser.set('kycReviewedAt', new Date());

      // Calculate risk level based on KYC data
      if (status === 'approved') {
        const riskLevel = await calculateKYCRiskLevel(verification);
        kycUser.set('riskLevel', riskLevel);
      }

      await kycUser.save(null, { useMasterKey: true });
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'KYC_VERIFICATION_REVIEWED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      verificationId,
      status,
      notes,
      reviewedUserId: verification.get('userId')
    });
    await auditLog.save(null, { useMasterKey: true });

    return verification.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get KYC verification status for current user
 */
Parse.Cloud.define('getKYCStatus', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const KYCVerification = Parse.Object.extend('KYCVerification');
    const query = new Parse.Query(KYCVerification);
    query.equalTo('userId', user.id);
    query.descending('createdAt');
    query.limit(1);

    const verification = await query.first({ useMasterKey: true });

    if (!verification) {
      return {
        status: 'not_submitted',
        message: 'KYC verification not submitted'
      };
    }

    return verification.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Calculate risk level based on KYC data
 */
async function calculateKYCRiskLevel(verification) {
  let riskScore = 0;

  // Check nationality against high-risk countries
  const highRiskCountries = ['XX', 'YY', 'ZZ']; // Replace with actual high-risk country codes
  if (highRiskCountries.includes(verification.get('nationality'))) {
    riskScore += 30;
  }

  // Check address against high-risk jurisdictions
  const address = verification.get('address') || {};
  if (address.country && highRiskCountries.includes(address.country)) {
    riskScore += 20;
  }

  // Check document type (some documents are considered higher risk)
  const highRiskDocumentTypes = ['temporary_id', 'provisional_license'];
  if (highRiskDocumentTypes.includes(verification.get('idDocumentType'))) {
    riskScore += 15;
  }

  // Check document expiry
  const expiryDate = verification.get('idDocumentExpiry');
  const daysUntilExpiry = Math.ceil((expiryDate - new Date()) / (1000 * 60 * 60 * 24));
  if (daysUntilExpiry < 30) {
    riskScore += 10;
  }

  // Determine risk level based on score
  let riskLevel = 'low';
  if (riskScore >= 50) {
    riskLevel = 'critical';
  } else if (riskScore >= 40) {
    riskLevel = 'high';
  } else if (riskScore >= 25) {
    riskLevel = 'medium';
  }

  return riskLevel;
}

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

/**
 * Get all pending KYC verifications (admin only)
 */
Parse.Cloud.define('getPendingKYCVerifications', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view KYC verifications');
  }

  try {
    const KYCVerification = Parse.Object.extend('KYCVerification');
    const query = new Parse.Query(KYCVerification);
    query.equalTo('status', 'pending');
    query.descending('createdAt');
    query.limit(50);

    const results = await query.find({ useMasterKey: true });
    return results.map(v => v.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Enhanced due diligence for high-risk customers
 */
Parse.Cloud.define('performEnhancedDueDiligence', async (request) => {
  const user = request.user;
  const { userId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to perform EDD');
  }

  if (!userId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'User ID is required');
  }

  try {
    // Get user's KYC verification
    const KYCVerification = Parse.Object.extend('KYCVerification');
    const kycQuery = new Parse.Query(KYCVerification);
    kycQuery.equalTo('userId', userId);
    kycQuery.equalTo('status', 'approved');
    kycQuery.descending('createdAt');
    kycQuery.limit(1);

    const verification = await kycQuery.first({ useMasterKey: true });

    if (!verification) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'KYC verification not found');
    }

    // Perform enhanced checks
    const eddResults = {
      sanctionsCheck: await performSanctionsCheck(verification),
      pepCheck: await performPEPCheck(verification),
      adverseMediaCheck: await performAdverseMediaCheck(verification),
      sourceOfFundsCheck: await performSourceOfFundsCheck(userId),
      businessRelationshipCheck: await performBusinessRelationshipCheck(userId)
    };

    // Calculate overall EDD risk score
    const eddRiskScore = calculateEDDRiskScore(eddResults);

    // Update user's EDD status
    const userQuery = new Parse.Query(Parse.User);
    const targetUser = await userQuery.get(userId, { useMasterKey: true });

    if (targetUser) {
      targetUser.set('eddStatus', 'completed');
      targetUser.set('eddCompletedAt', new Date());
      targetUser.set('eddRiskScore', eddRiskScore);
      targetUser.set('eddResults', eddResults);
      await targetUser.save(null, { useMasterKey: true });
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'ENHANCED_DUE_DILIGENCE_PERFORMED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      targetUserId: userId,
      eddRiskScore,
      eddResults
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      userId,
      eddRiskScore,
      eddResults
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Perform sanctions check
 */
async function performSanctionsCheck(verification) {
  // In a real implementation, this would query actual sanctions databases
  const firstName = verification.get('firstName').toLowerCase();
  const lastName = verification.get('lastName').toLowerCase();
  const fullName = `${firstName} ${lastName}`;

  // Mock sanctions check
  const sanctionsList = [
    'sanctioned person 1',
    'sanctioned person 2'
  ];

  const isSanctioned = sanctionsList.some(name => fullName.includes(name.toLowerCase()));

  return {
    status: isSanctioned ? 'match' : 'no_match',
    details: isSanctioned ? 'User appears on sanctions list' : 'No sanctions match found'
  };
}

/**
 * Perform PEP (Politically Exposed Persons) check
 */
async function performPEPCheck(verification) {
  // In a real implementation, this would query actual PEP databases
  const firstName = verification.get('firstName').toLowerCase();
  const lastName = verification.get('lastName').toLowerCase();
  const fullName = `${firstName} ${lastName}`;

  // Mock PEP check
  const pepList = [
    'politician 1',
    'politician 2'
  ];

  const isPEP = pepList.some(name => fullName.includes(name.toLowerCase()));

  return {
    status: isPEP ? 'match' : 'no_match',
    details: isPEP ? 'User appears on PEP list' : 'No PEP match found'
  };
}

/**
 * Perform adverse media check
 */
async function performAdverseMediaCheck(verification) {
  // In a real implementation, this would search news and media sources
  const firstName = verification.get('firstName').toLowerCase();
  const lastName = verification.get('lastName').toLowerCase();

  // Mock adverse media check
  const adverseMediaList = [
    'fraudster 1',
    'criminal 1'
  ];

  const hasAdverseMedia = adverseMediaList.some(name => 
    firstName.includes(name.toLowerCase()) || lastName.includes(name.toLowerCase())
  );

  return {
    status: hasAdverseMedia ? 'found' : 'not_found',
    details: hasAdverseMedia ? 'Adverse media found' : 'No adverse media found'
  };
}

/**
 * Perform source of funds check
 */
async function performSourceOfFundsCheck(userId) {
  // In a real implementation, this would analyze transaction patterns and sources
  const Transaction = Parse.Object.extend('Transaction');
  const query = new Parse.Query(Transaction);
  query.equalTo('userId', userId);
  query.limit(100);
  query.descending('createdAt');

  const transactions = await query.find({ useMasterKey: true });

  // Analyze transaction patterns
  const totalAmount = transactions.reduce((sum, t) => sum + (t.get('amount') || 0), 0);
  const avgAmount = totalAmount / transactions.length;
  const sources = new Set(transactions.map(t => t.get('source')));

  return {
    totalTransactions: transactions.length,
    totalAmount,
    averageAmount: avgAmount,
    sources: Array.from(sources),
    riskLevel: sources.size > 5 ? 'medium' : 'low'
  };
}

/**
 * Perform business relationship check
 */
async function performBusinessRelationshipCheck(userId) {
  // In a real implementation, this would check business relationships and connections
  const Transaction = Parse.Object.extend('Transaction');
  const query = new Parse.Query(Transaction);
  query.equalTo('userId', userId);
  query.limit(50);
  query.descending('createdAt');

  const transactions = await query.find({ useMasterKey: true });

  // Get unique counterparties
  const counterparties = new Set();
  transactions.forEach(t => {
    const metadata = t.get('metadata') || {};
    if (metadata.counterparty) {
      counterparties.add(metadata.counterparty);
    }
  });

  return {
    uniqueCounterparties: counterparties.size,
    riskLevel: counterparties.size > 20 ? 'high' : 'low'
  };
}

/**
 * Calculate EDD risk score
 */
function calculateEDDRiskScore(eddResults) {
  let riskScore = 0;

  // Sanctions check
  if (eddResults.sanctionsCheck.status === 'match') {
    riskScore += 50;
  }

  // PEP check
  if (eddResults.pepCheck.status === 'match') {
    riskScore += 30;
  }

  // Adverse media check
  if (eddResults.adverseMediaCheck.status === 'found') {
    riskScore += 25;
  }

  // Source of funds check
  if (eddResults.sourceOfFundsCheck.riskLevel === 'medium') {
    riskScore += 15;
  }

  // Business relationship check
  if (eddResults.businessRelationshipCheck.riskLevel === 'high') {
    riskScore += 20;
  }

  return Math.min(100, riskScore);
}
