const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Compliance

/**
 * Check entity against sanctions lists
 */
Parse.Cloud.define('checkSanctions', async (request) => {
  const user = request.user;
  const { entityType, entityId, name, dateOfBirth, nationality, address } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!entityType || !entityId || !name) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Entity type, ID and name are required');
  }

  try {
    // Perform sanctions check
    const sanctionsCheck = await performSanctionsCheck({
      name,
      dateOfBirth,
      nationality,
      address
    });

    // Create sanctions check record
    const SanctionsCheck = Parse.Object.extend('SanctionsCheck');
    const checkRecord = new SanctionsCheck();

    checkRecord.set('entityType', entityType);
    checkRecord.set('entityId', entityId);
    checkRecord.set('name', name);
    checkRecord.set('dateOfBirth', dateOfBirth ? new Date(dateOfBirth) : null);
    checkRecord.set('nationality', nationality);
    checkRecord.set('address', address);
    checkRecord.set('isMatch', sanctionsCheck.isMatch);
    checkRecord.set('matchDetails', sanctionsCheck.matchDetails);
    checkRecord.set('checkedAt', new Date());
    checkRecord.set('checkedBy', user.id);

    await checkRecord.save(null, { useMasterKey: true });

    // Create alert if match found
    if (sanctionsCheck.isMatch) {
      await createSanctionsAlert(checkRecord, user);
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SANCTIONS_CHECK_PERFORMED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      entityType,
      entityId,
      name,
      isMatch: sanctionsCheck.isMatch,
      matchDetails: sanctionsCheck.matchDetails
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      isMatch: sanctionsCheck.isMatch,
      matchDetails: sanctionsCheck.matchDetails,
      checkId: checkRecord.id
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Perform sanctions check
 */
async function performSanctionsCheck(entity) {
  // In a real implementation, this would query actual sanctions databases
  // such as OFAC, EU Sanctions, UN Sanctions, etc.

  const sanctionsLists = {
    ofac: [
      { name: 'sanctioned person 1', type: 'individual', country: 'XX' },
      { name: 'sanctioned entity 1', type: 'entity', country: 'YY' }
    ],
    eu: [
      { name: 'sanctioned person 2', type: 'individual', country: 'ZZ' }
    ],
    un: [
      { name: 'sanctioned entity 2', type: 'entity', country: 'AA' }
    ]
  };

  const entityName = entity.name.toLowerCase();
  let isMatch = false;
  const matchDetails = [];

  for (const [listName, list] of Object.entries(sanctionsLists)) {
    for (const sanctionedEntity of list) {
      if (entityName.includes(sanctionedEntity.name.toLowerCase())) {
        isMatch = true;
        matchDetails.push({
          list: listName,
          name: sanctionedEntity.name,
          type: sanctionedEntity.type,
          country: sanctionedEntity.country
        });
      }
    }
  }

  return {
    isMatch,
    matchDetails
  };
}

/**
 * Check entity against PEP (Politically Exposed Persons) list
 */
Parse.Cloud.define('checkPEP', async (request) => {
  const user = request.user;
  const { entityType, entityId, name, position, country } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!entityType || !entityId || !name) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Entity type, ID and name are required');
  }

  try {
    // Perform PEP check
    const pepCheck = await performPEPCheck({
      name,
      position,
      country
    });

    // Create PEP check record
    const PEPCheck = Parse.Object.extend('PEPCheck');
    const checkRecord = new PEPCheck();

    checkRecord.set('entityType', entityType);
    checkRecord.set('entityId', entityId);
    checkRecord.set('name', name);
    checkRecord.set('position', position);
    checkRecord.set('country', country);
    checkRecord.set('isMatch', pepCheck.isMatch);
    checkRecord.set('matchDetails', pepCheck.matchDetails);
    checkRecord.set('checkedAt', new Date());
    checkRecord.set('checkedBy', user.id);

    await checkRecord.save(null, { useMasterKey: true });

    // Create alert if match found
    if (pepCheck.isMatch) {
      await createPEPAlert(checkRecord, user);
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'PEP_CHECK_PERFORMED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      entityType,
      entityId,
      name,
      isMatch: pepCheck.isMatch,
      matchDetails: pepCheck.matchDetails
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      isMatch: pepCheck.isMatch,
      matchDetails: pepCheck.matchDetails,
      checkId: checkRecord.id
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Perform PEP check
 */
async function performPEPCheck(entity) {
  // In a real implementation, this would query actual PEP databases
  // such as World Check, Dow Jones, etc.

  const pepList = [
    { name: 'politician 1', position: 'Minister', country: 'XX' },
    { name: 'politician 2', position: 'Senator', country: 'YY' },
    { name: 'politician 3', position: 'President', country: 'ZZ' }
  ];

  const entityName = entity.name.toLowerCase();
  let isMatch = false;
  const matchDetails = [];

  for (const pep of pepList) {
    if (entityName.includes(pep.name.toLowerCase())) {
      isMatch = true;
      matchDetails.push({
        name: pep.name,
        position: pep.position,
        country: pep.country
      });
    }
  }

  return {
    isMatch,
    matchDetails
  };
}

/**
 * Check entity against adverse media
 */
Parse.Cloud.define('checkAdverseMedia', async (request) => {
  const user = request.user;
  const { entityType, entityId, name } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!entityType || !entityId || !name) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Entity type, ID and name are required');
  }

  try {
    // Perform adverse media check
    const adverseMediaCheck = await performAdverseMediaCheck({
      name
    });

    // Create adverse media check record
    const AdverseMediaCheck = Parse.Object.extend('AdverseMediaCheck');
    const checkRecord = new AdverseMediaCheck();

    checkRecord.set('entityType', entityType);
    checkRecord.set('entityId', entityId);
    checkRecord.set('name', name);
    checkRecord.set('isMatch', adverseMediaCheck.isMatch);
    checkRecord.set('matchDetails', adverseMediaCheck.matchDetails);
    checkRecord.set('checkedAt', new Date());
    checkRecord.set('checkedBy', user.id);

    await checkRecord.save(null, { useMasterKey: true });

    // Create alert if match found
    if (adverseMediaCheck.isMatch) {
      await createAdverseMediaAlert(checkRecord, user);
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'ADVERSE_MEDIA_CHECK_PERFORMED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      entityType,
      entityId,
      name,
      isMatch: adverseMediaCheck.isMatch,
      matchDetails: adverseMediaCheck.matchDetails
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      isMatch: adverseMediaCheck.isMatch,
      matchDetails: adverseMediaCheck.matchDetails,
      checkId: checkRecord.id
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Perform adverse media check
 */
async function performAdverseMediaCheck(entity) {
  // In a real implementation, this would query news databases
  // and other media sources for negative coverage

  const adverseMediaList = [
    { name: 'person 1', type: 'fraud', description: 'Involved in financial fraud' },
    { name: 'entity 1', type: 'corruption', description: 'Corruption allegations' }
  ];

  const entityName = entity.name.toLowerCase();
  let isMatch = false;
  const matchDetails = [];

  for (const media of adverseMediaList) {
    if (entityName.includes(media.name.toLowerCase())) {
      isMatch = true;
      matchDetails.push({
        name: media.name,
        type: media.type,
        description: media.description
      });
    }
  }

  return {
    isMatch,
    matchDetails
  };
}

/**
 * Generate compliance report
 */
Parse.Cloud.define('generateComplianceReport', async (request) => {
  const user = request.user;
  const { startDate, endDate, reportType } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to generate compliance reports');
  }

  if (!startDate || !endDate || !reportType) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Start date, end date and report type are required');
  }

  try {
    const reportData = await generateReportData(startDate, endDate, reportType);

    // Create compliance report record
    const ComplianceReport = Parse.Object.extend('ComplianceReport');
    const report = new ComplianceReport();

    report.set('reportType', reportType);
    report.set('startDate', new Date(startDate));
    report.set('endDate', new Date(endDate));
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
      reportData
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Generate report data
 */
async function generateReportData(startDate, endDate, reportType) {
  const start = new Date(startDate);
  const end = new Date(endDate);

  switch (reportType) {
    case 'sanctions':
      return await generateSanctionsReport(start, end);
    case 'pep':
      return await generatePEPReport(start, end);
    case 'adverseMedia':
      return await generateAdverseMediaReport(start, end);
    case 'aml':
      return await generateAMLReport(start, end);
    default:
      throw new Error('Invalid report type');
  }
}

/**
 * Generate sanctions report
 */
async function generateSanctionsReport(startDate, endDate) {
  const SanctionsCheck = Parse.Object.extend('SanctionsCheck');
  const query = new Parse.Query(SanctionsCheck);
  query.greaterThanOrEqualTo('checkedAt', startDate);
  query.lessThanOrEqualTo('checkedAt', endDate);
  query.descending('checkedAt');

  const results = await query.find({ useMasterKey: true });

  const totalChecks = results.length;
  const matches = results.filter(r => r.get('isMatch'));
  const totalMatches = matches.length;

  return {
    totalChecks,
    totalMatches,
    matchRate: totalChecks > 0 ? (totalMatches / totalChecks * 100).toFixed(2) : 0,
    matches: matches.map(m => m.toJSON())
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
  query.descending('checkedAt');

  const results = await query.find({ useMasterKey: true });

  const totalChecks = results.length;
  const matches = results.filter(r => r.get('isMatch'));
  const totalMatches = matches.length;

  return {
    totalChecks,
    totalMatches,
    matchRate: totalChecks > 0 ? (totalMatches / totalChecks * 100).toFixed(2) : 0,
    matches: matches.map(m => m.toJSON())
  };
}

/**
 * Generate adverse media report
 */
async function generateAdverseMediaReport(startDate, endDate) {
  const AdverseMediaCheck = Parse.Object.extend('AdverseMediaCheck');
  const query = new Parse.Query(AdverseMediaCheck);
  query.greaterThanOrEqualTo('checkedAt', startDate);
  query.lessThanOrEqualTo('checkedAt', endDate);
  query.descending('checkedAt');

  const results = await query.find({ useMasterKey: true });

  const totalChecks = results.length;
  const matches = results.filter(r => r.get('isMatch'));
  const totalMatches = matches.length;

  return {
    totalChecks,
    totalMatches,
    matchRate: totalChecks > 0 ? (totalMatches / totalChecks * 100).toFixed(2) : 0,
    matches: matches.map(m => m.toJSON())
  };
}

/**
 * Generate AML report
 */
async function generateAMLReport(startDate, endDate) {
  const Transaction = Parse.Object.extend('Transaction');
  const query = new Parse.Query(Transaction);
  query.greaterThanOrEqualTo('createdAt', startDate);
  query.lessThanOrEqualTo('createdAt', endDate);
  query.descending('createdAt');

  const results = await query.find({ useMasterKey: true });

  const totalTransactions = results.length;
  const flaggedTransactions = results.filter(t => t.get('amlRiskScore') >= config.fraudDetection.thresholds.high);
  const totalFlagged = flaggedTransactions.length;

  return {
    totalTransactions,
    totalFlagged,
    flagRate: totalTransactions > 0 ? (totalFlagged / totalTransactions * 100).toFixed(2) : 0,
    flaggedTransactions: flaggedTransactions.map(t => t.toJSON())
  };
}

/**
 * Create sanctions alert
 */
async function createSanctionsAlert(checkRecord, user) {
  const Alert = Parse.Object.extend('Alert');
  const alert = new Alert();

  alert.set('type', 'sanctions');
  alert.set('severity', 'critical');
  alert.set('title', 'Sanctions Match Detected');
  alert.set('description', `Entity ${checkRecord.get('name')} matches sanctions list`);
  alert.set('userId', user.id);
  alert.set('isResolved', false);
  alert.set('metadata', {
    checkId: checkRecord.id,
    entityType: checkRecord.get('entityType'),
    entityId: checkRecord.get('entityId'),
    matchDetails: checkRecord.get('matchDetails')
  });

  await alert.save(null, { useMasterKey: true });
}

/**
 * Create PEP alert
 */
async function createPEPAlert(checkRecord, user) {
  const Alert = Parse.Object.extend('Alert');
  const alert = new Alert();

  alert.set('type', 'pep');
  alert.set('severity', 'high');
  alert.set('title', 'PEP Match Detected');
  alert.set('description', `Entity ${checkRecord.get('name')} matches PEP list`);
  alert.set('userId', user.id);
  alert.set('isResolved', false);
  alert.set('metadata', {
    checkId: checkRecord.id,
    entityType: checkRecord.get('entityType'),
    entityId: checkRecord.get('entityId'),
    matchDetails: checkRecord.get('matchDetails')
  });

  await alert.save(null, { useMasterKey: true });
}

/**
 * Create adverse media alert
 */
async function createAdverseMediaAlert(checkRecord, user) {
  const Alert = Parse.Object.extend('Alert');
  const alert = new Alert();

  alert.set('type', 'adverseMedia');
  alert.set('severity', 'medium');
  alert.set('title', 'Adverse Media Match Detected');
  alert.set('description', `Entity ${checkRecord.get('name')} has adverse media coverage`);
  alert.set('userId', user.id);
  alert.set('isResolved', false);
  alert.set('metadata', {
    checkId: checkRecord.id,
    entityType: checkRecord.get('entityType'),
    entityId: checkRecord.get('entityId'),
    matchDetails: checkRecord.get('matchDetails')
  });

  await alert.save(null, { useMasterKey: true });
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
