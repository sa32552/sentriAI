const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Regulatory Reporting

/**
 * Generate Suspicious Transaction Report (STR)
 */
Parse.Cloud.define('generateSTR', async (request) => {
  const user = request.user;
  const { transactionId, suspiciousActivityDetails, evidence } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!transactionId || !suspiciousActivityDetails) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Transaction ID and suspicious activity details are required');
  }

  try {
    const Transaction = Parse.Object.extend('Transaction');
    const transactionQuery = new Parse.Query(Transaction);
    const transaction = await transactionQuery.get(transactionId, { useMasterKey: true });

    if (!transaction) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Transaction not found');
    }

    // Create STR record
    const STR = Parse.Object.extend('SuspiciousTransactionReport');
    const str = new STR();

    str.set('transactionId', transactionId);
    str.set('reportingUserId', user.id);
    str.set('reportingUserEmail', user.getEmail());
    str.set('suspiciousActivityDetails', suspiciousActivityDetails);
    str.set('evidence', evidence || []);
    str.set('status', 'pending');
    str.set('submittedAt', new Date());

    // Get transaction details
    str.set('transactionAmount', transaction.get('amount'));
    str.set('transactionCurrency', transaction.get('currency'));
    str.set('transactionDate', transaction.get('createdAt'));
    str.set('transactionDescription', transaction.get('description'));
    str.set('transactionSource', transaction.get('source'));

    // Get user details
    const userId = transaction.get('userId');
    const userQuery = new Parse.Query(Parse.User);
    const transactionUser = await userQuery.get(userId, { useMasterKey: true });

    if (transactionUser) {
      str.set('subjectUserId', userId);
      str.set('subjectUserName', `${transactionUser.get('firstName') || ''} ${transactionUser.get('lastName') || ''}`);
      str.set('subjectUserEmail', transactionUser.get('email'));
    }

    await str.save(null, { useMasterKey: true });

    // Create alert
    const Alert = Parse.Object.extend('Alert');
    const alert = new Alert();
    alert.set('type', 'aml');
    alert.set('severity', 'critical');
    alert.set('title', 'Suspicious Transaction Report Submitted');
    alert.set('description', `STR submitted for transaction ${transactionId}`);
    alert.set('transactionId', transactionId);
    alert.set('userId', user.id);
    alert.set('isResolved', false);
    alert.set('metadata', {
      strId: str.id,
      suspiciousActivityDetails,
      evidence
    });
    await alert.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'STR_SUBMITTED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      transactionId,
      strId: str.id,
      suspiciousActivityDetails
    });
    await auditLog.save(null, { useMasterKey: true });

    return str.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get all STRs (admin only)
 */
Parse.Cloud.define('getSTRs', async (request) => {
  const user = request.user;
  const { status, startDate, endDate, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view STRs');
  }

  try {
    const STR = Parse.Object.extend('SuspiciousTransactionReport');
    const query = new Parse.Query(STR);

    if (status) {
      query.equalTo('status', status);
    }

    if (startDate) {
      query.greaterThanOrEqualTo('submittedAt', new Date(startDate));
    }

    if (endDate) {
      query.lessThanOrEqualTo('submittedAt', new Date(endDate));
    }

    query.descending('submittedAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(str => str.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Submit STR to regulatory body
 */
Parse.Cloud.define('submitSTRToRegulator', async (request) => {
  const user = request.user;
  const { strId, regulator } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!strId || !regulator) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'STR ID and regulator are required');
  }

  try {
    const STR = Parse.Object.extend('SuspiciousTransactionReport');
    const query = new Parse.Query(STR);
    const str = await query.get(strId, { useMasterKey: true });

    if (!str) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'STR not found');
    }

    // Generate STR in required format
    const strData = await generateSTRFormat(str, regulator);

    // Submit to regulator (in real implementation, this would call regulator's API)
    const submissionResult = await submitToRegulator(regulator, strData);

    // Update STR record
    str.set('status', 'submitted');
    str.set('submittedToRegulator', regulator);
    str.set('submittedToRegulatorAt', new Date());
    str.set('regulatorReference', submissionResult.reference);
    str.set('regulatorSubmissionDetails', submissionResult.details);
    await str.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'STR_SUBMITTED_TO_REGULATOR');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      strId,
      regulator,
      reference: submissionResult.reference
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      strId,
      regulator,
      reference: submissionResult.reference,
      status: 'submitted'
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Generate STR in required format
 */
async function generateSTRFormat(str, regulator) {
  // Different regulators require different formats
  // This function generates the appropriate format based on the regulator

  const transactionData = {
    transactionId: str.get('transactionId'),
    amount: str.get('transactionAmount'),
    currency: str.get('transactionCurrency'),
    date: str.get('transactionDate'),
    description: str.get('transactionDescription'),
    source: str.get('transactionSource')
  };

  const subjectData = {
    userId: str.get('subjectUserId'),
    name: str.get('subjectUserName'),
    email: str.get('subjectUserEmail')
  };

  const reportingData = {
    userId: str.get('reportingUserId'),
    email: str.get('reportingUserEmail'),
    date: str.get('submittedAt')
  };

  switch (regulator) {
    case 'FATF':
      return generateFATFSTR(transactionData, subjectData, reportingData, str);
    case 'OFAC':
      return generateOFACSTR(transactionData, subjectData, reportingData, str);
    case 'EU':
      return generateEUStr(transactionData, subjectData, reportingData, str);
    default:
      return generateGenericSTR(transactionData, subjectData, reportingData, str);
  }
}

/**
 * Generate FATF format STR
 */
function generateFATFSTR(transactionData, subjectData, reportingData, str) {
  return {
    format: 'FATF',
    version: '1.0',
    reportingEntity: {
      name: 'SentriAI',
      identification: 'SENTRIAI-001'
    },
    reportDate: reportingData.date.toISOString(),
    suspiciousActivity: {
      description: str.get('suspiciousActivityDetails'),
      type: 'money_laundering',
      indicators: str.get('evidence') || []
    },
    transaction: transactionData,
    subject: subjectData,
    reporter: {
      userId: reportingData.userId,
      email: reportingData.email
    }
  };
}

/**
 * Generate OFAC format STR
 */
function generateOFACSTR(transactionData, subjectData, reportingData, str) {
  return {
    format: 'OFAC',
    version: '2.1',
    reportType: 'STR',
    filingDate: reportingData.date.toISOString(),
    suspiciousActivity: {
      description: str.get('suspiciousActivityDetails'),
      evidence: str.get('evidence') || []
    },
    transaction: {
      ...transactionData,
      date: transactionData.date.toISOString()
    },
    subject: subjectData,
    filer: {
      userId: reportingData.userId,
      email: reportingData.email
    }
  };
}

/**
 * Generate EU format STR
 */
function generateEUStr(transactionData, subjectData, reportingData, str) {
  return {
    format: 'EU',
    version: '3.0',
    reportingDate: reportingData.date.toISOString(),
    suspiciousActivity: {
      description: str.get('suspiciousActivityDetails'),
      type: 'aml',
      indicators: str.get('evidence') || []
    },
    transaction: {
      ...transactionData,
      date: transactionData.date.toISOString()
    },
    subject: subjectData,
    reporter: {
      userId: reportingData.userId,
      email: reportingData.email
    }
  };
}

/**
 * Generate generic STR format
 */
function generateGenericSTR(transactionData, subjectData, reportingData, str) {
  return {
    format: 'GENERIC',
    version: '1.0',
    reportDate: reportingData.date.toISOString(),
    suspiciousActivity: {
      description: str.get('suspiciousActivityDetails'),
      evidence: str.get('evidence') || []
    },
    transaction: {
      ...transactionData,
      date: transactionData.date.toISOString()
    },
    subject: subjectData,
    reporter: {
      userId: reportingData.userId,
      email: reportingData.email
    }
  };
}

/**
 * Submit STR to regulator
 */
async function submitToRegulator(regulator, strData) {
  // In a real implementation, this would call the regulator's API
  // For now, we'll simulate the submission

  return {
    success: true,
    reference: `${regulator.toUpperCase()}-${Date.now()}`,
    submittedAt: new Date().toISOString(),
    details: {
      format: strData.format,
      version: strData.version
    }
  };
}

/**
 * Generate Currency Transaction Report (CTR)
 */
Parse.Cloud.define('generateCTR', async (request) => {
  const user = request.user;
  const { transactionId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!transactionId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Transaction ID is required');
  }

  try {
    const Transaction = Parse.Object.extend('Transaction');
    const transactionQuery = new Parse.Query(Transaction);
    const transaction = await transactionQuery.get(transactionId, { useMasterKey: true });

    if (!transaction) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Transaction not found');
    }

    // Check if transaction meets CTR threshold
    const ctrThreshold = 10000; // Example threshold
    if (transaction.get('amount') < ctrThreshold) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Transaction does not meet CTR threshold');
    }

    // Create CTR record
    const CTR = Parse.Object.extend('CurrencyTransactionReport');
    const ctr = new CTR();

    ctr.set('transactionId', transactionId);
    ctr.set('reportingUserId', user.id);
    ctr.set('reportingUserEmail', user.getEmail());
    ctr.set('status', 'pending');
    ctr.set('submittedAt', new Date());

    // Get transaction details
    ctr.set('transactionAmount', transaction.get('amount'));
    ctr.set('transactionCurrency', transaction.get('currency'));
    ctr.set('transactionDate', transaction.get('createdAt'));
    ctr.set('transactionDescription', transaction.get('description'));
    ctr.set('transactionSource', transaction.get('source'));

    // Get user details
    const userId = transaction.get('userId');
    const userQuery = new Parse.Query(Parse.User);
    const transactionUser = await userQuery.get(userId, { useMasterKey: true });

    if (transactionUser) {
      ctr.set('subjectUserId', userId);
      ctr.set('subjectUserName', `${transactionUser.get('firstName') || ''} ${transactionUser.get('lastName') || ''}`);
      ctr.set('subjectUserEmail', transactionUser.get('email'));
    }

    await ctr.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'CTR_GENERATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      transactionId,
      ctrId: ctr.id
    });
    await auditLog.save(null, { useMasterKey: true });

    return ctr.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Generate SAR (Suspicious Activity Report)
 */
Parse.Cloud.define('generateSAR', async (request) => {
  const user = request.user;
  const { activityType, activityDetails, involvedParties, evidence, timeframe } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!activityType || !activityDetails) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Activity type and details are required');
  }

  try {
    // Create SAR record
    const SAR = Parse.Object.extend('SuspiciousActivityReport');
    const sar = new SAR();

    sar.set('reportingUserId', user.id);
    sar.set('reportingUserEmail', user.getEmail());
    sar.set('activityType', activityType);
    sar.set('activityDetails', activityDetails);
    sar.set('involvedParties', involvedParties || []);
    sar.set('evidence', evidence || []);
    sar.set('timeframe', timeframe);
    sar.set('status', 'pending');
    sar.set('submittedAt', new Date());

    await sar.save(null, { useMasterKey: true });

    // Create alert
    const Alert = Parse.Object.extend('Alert');
    const alert = new Alert();
    alert.set('type', 'aml');
    alert.set('severity', 'critical');
    alert.set('title', 'Suspicious Activity Report Submitted');
    alert.set('description', `SAR submitted for ${activityType}`);
    alert.set('userId', user.id);
    alert.set('isResolved', false);
    alert.set('metadata', {
      sarId: sar.id,
      activityType,
      activityDetails
    });
    await alert.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SAR_SUBMITTED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      sarId: sar.id,
      activityType,
      activityDetails
    });
    await auditLog.save(null, { useMasterKey: true });

    return sar.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get all SARs (admin only)
 */
Parse.Cloud.define('getSARs', async (request) => {
  const user = request.user;
  const { status, activityType, startDate, endDate, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view SARs');
  }

  try {
    const SAR = Parse.Object.extend('SuspiciousActivityReport');
    const query = new Parse.Query(SAR);

    if (status) {
      query.equalTo('status', status);
    }

    if (activityType) {
      query.equalTo('activityType', activityType);
    }

    if (startDate) {
      query.greaterThanOrEqualTo('submittedAt', new Date(startDate));
    }

    if (endDate) {
      query.lessThanOrEqualTo('submittedAt', new Date(endDate));
    }

    query.descending('submittedAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(sar => sar.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Generate compliance report
 */
Parse.Cloud.define('generateComplianceReport', async (request) => {
  const user = request.user;
  const { reportType, startDate, endDate, format = 'pdf' } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to generate compliance reports');
  }

  if (!reportType || !startDate || !endDate) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Report type, start date and end date are required');
  }

  try {
    const reportData = await generateReportData(reportType, new Date(startDate), new Date(endDate));

    // Create compliance report record
    const ComplianceReport = Parse.Object.extend('ComplianceReport');
    const report = new ComplianceReport();

    report.set('reportType', reportType);
    report.set('startDate', new Date(startDate));
    report.set('endDate', new Date(endDate));
    report.set('format', format);
    report.set('data', reportData);
    report.set('generatedAt', new Date());
    report.set('generatedBy', user.id);

    await report.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'COMPLIANCE_REPORT_GENERATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      reportType,
      startDate,
      endDate,
      reportId: report.id
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      reportId: report.id,
      reportType,
      format,
      data: reportData
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Generate report data
 */
async function generateReportData(reportType, startDate, endDate) {
  switch (reportType) {
    case 'aml':
      return await generateAMLReport(startDate, endDate);
    case 'kyc':
      return await generateKYCReport(startDate, endDate);
    case 'sanctions':
      return await generateSanctionsReport(startDate, endDate);
    case 'pep':
      return await generatePEPReport(startDate, endDate);
    case 'compliance':
      return await generateComplianceSummaryReport(startDate, endDate);
    default:
      throw new Error('Invalid report type');
  }
}

/**
 * Generate AML report
 */
async function generateAMLReport(startDate, endDate) {
  const Transaction = Parse.Object.extend('Transaction');
  const query = new Parse.Query(Transaction);
  query.greaterThanOrEqualTo('createdAt', startDate);
  query.lessThanOrEqualTo('createdAt', endDate);

  const transactions = await query.find({ useMasterKey: true });

  const totalTransactions = transactions.length;
  const totalAmount = transactions.reduce((sum, t) => sum + (t.get('amount') || 0), 0);
  const flaggedTransactions = transactions.filter(t => t.get('isFraudulent')).length;
  const blockedTransactions = transactions.filter(t => t.get('status') === 'blocked').length;

  return {
    summary: {
      period: {
        start: startDate.toISOString(),
        end: endDate.toISOString()
      },
      totalTransactions,
      totalAmount,
      flaggedTransactions,
      blockedTransactions,
      flagRate: totalTransactions > 0 ? (flaggedTransactions / totalTransactions * 100).toFixed(2) : 0,
      blockRate: totalTransactions > 0 ? (blockedTransactions / totalTransactions * 100).toFixed(2) : 0
    },
    transactions: transactions.map(t => ({
      id: t.id,
      amount: t.get('amount'),
      currency: t.get('currency'),
      status: t.get('status'),
      riskScore: t.get('riskScore'),
      isFraudulent: t.get('isFraudulent'),
      createdAt: t.get('createdAt')
    }))
  };
}

/**
 * Generate KYC report
 */
async function generateKYCReport(startDate, endDate) {
  const KYCVerification = Parse.Object.extend('KYCVerification');
  const query = new Parse.Query(KYCVerification);
  query.greaterThanOrEqualTo('createdAt', startDate);
  query.lessThanOrEqualTo('createdAt', endDate);

  const verifications = await query.find({ useMasterKey: true });

  const totalVerifications = verifications.length;
  const approvedVerifications = verifications.filter(v => v.get('status') === 'approved').length;
  const rejectedVerifications = verifications.filter(v => v.get('status') === 'rejected').length;
  const pendingVerifications = verifications.filter(v => v.get('status') === 'pending').length;

  return {
    summary: {
      period: {
        start: startDate.toISOString(),
        end: endDate.toISOString()
      },
      totalVerifications,
      approvedVerifications,
      rejectedVerifications,
      pendingVerifications,
      approvalRate: totalVerifications > 0 ? (approvedVerifications / totalVerifications * 100).toFixed(2) : 0
    },
    verifications: verifications.map(v => ({
      id: v.id,
      userId: v.get('userId'),
      status: v.get('status'),
      submittedAt: v.get('submittedAt'),
      reviewedAt: v.get('reviewedAt')
    }))
  };
}

/**
 * Generate sanctions report
 */
async function generateSanctionsReport(startDate, endDate) {
  const SanctionsCheck = Parse.Object.extend('SanctionsCheck');
  const query = new Parse.Query(SanctionsCheck);
  query.greaterThanOrEqualTo('checkedAt', startDate);
  query.lessThanOrEqualTo('checkedAt', endDate);

  const checks = await query.find({ useMasterKey: true });

  const totalChecks = checks.length;
  const matches = checks.filter(c => c.get('isMatch')).length;

  return {
    summary: {
      period: {
        start: startDate.toISOString(),
        end: endDate.toISOString()
      },
      totalChecks,
      matches,
      matchRate: totalChecks > 0 ? (matches / totalChecks * 100).toFixed(2) : 0
    },
    checks: checks.map(c => ({
      id: c.id,
      entityType: c.get('entityType'),
      entityId: c.get('entityId'),
      name: c.get('name'),
      isMatch: c.get('isMatch'),
      checkedAt: c.get('checkedAt')
    }))
  };
}

/**
 * Generate PEP report
 */
async function generatePEPReport(startDate, endDate) {
  const PEPCheck = Parse.Object.extend('PEPCheck');
  const query = new Parse.Query(PEPCheck);
  query.greaterThanOrEqualTo('checkedAt', startDate);
  query.lessThanOrEqualTo('checkedAt', endDate);

  const checks = await query.find({ useMasterKey: true });

  const totalChecks = checks.length;
  const matches = checks.filter(c => c.get('isMatch')).length;

  return {
    summary: {
      period: {
        start: startDate.toISOString(),
        end: endDate.toISOString()
      },
      totalChecks,
      matches,
      matchRate: totalChecks > 0 ? (matches / totalChecks * 100).toFixed(2) : 0
    },
    checks: checks.map(c => ({
      id: c.id,
      entityType: c.get('entityType'),
      entityId: c.get('entityId'),
      name: c.get('name'),
      isMatch: c.get('isMatch'),
      checkedAt: c.get('checkedAt')
    }))
  };
}

/**
 * Generate compliance summary report
 */
async function generateComplianceSummaryReport(startDate, endDate) {
  const [amlReport, kycReport, sanctionsReport, pepReport] = await Promise.all([
    generateAMLReport(startDate, endDate),
    generateKYCReport(startDate, endDate),
    generateSanctionsReport(startDate, endDate),
    generatePEPReport(startDate, endDate)
  ]);

  return {
    aml: amlReport,
    kyc: kycReport,
    sanctions: sanctionsReport,
    pep: pepReport
  };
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
