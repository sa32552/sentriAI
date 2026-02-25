const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for AML (Anti-Money Laundering)

/**
 * Analyze a transaction for AML risks
 */
Parse.Cloud.define('analyzeAMLTransaction', async (request) => {
  const { transactionId } = request.params;
  const user = request.user;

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

    // Calculate risk score based on multiple factors
    const riskFactors = await calculateAMLRiskFactors(transaction);
    const riskScore = calculateOverallRiskScore(riskFactors);

    // Update transaction with AML analysis results
    transaction.set('amlRiskScore', riskScore);
    transaction.set('amlRiskFactors', riskFactors);
    transaction.set('amlAnalyzedAt', new Date());
    transaction.set('amlAnalyzedBy', user.id);

    // Create alert if risk score is high
    if (riskScore >= config.fraudDetection.thresholds.high) {
      await createAMLAlert(transaction, riskScore, riskFactors, user);
    }

    await transaction.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'AML_TRANSACTION_ANALYZED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      transactionId,
      riskScore,
      riskFactors
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      transactionId,
      riskScore,
      riskFactors,
      status: riskScore >= config.fraudDetection.thresholds.high ? 'flagged' : 'approved'
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Calculate AML risk factors for a transaction
 */
async function calculateAMLRiskFactors(transaction) {
  const factors = {};

  // Amount-based risk
  const amount = transaction.get('amount') || 0;
  factors.amountRisk = calculateAmountRisk(amount);

  // Frequency-based risk
  factors.frequencyRisk = await calculateFrequencyRisk(transaction);

  // Pattern-based risk
  factors.patternRisk = await calculatePatternRisk(transaction);

  // Location-based risk
  factors.locationRisk = await calculateLocationRisk(transaction);

  // Velocity-based risk
  factors.velocityRisk = await calculateVelocityRisk(transaction);

  // Customer risk profile
  factors.customerRisk = await calculateCustomerRisk(transaction);

  // Sanctions screening
  factors.sanctionsRisk = await checkSanctions(transaction);

  // PEP (Politically Exposed Persons) screening
  factors.pepRisk = await checkPEP(transaction);

  return factors;
}

/**
 * Calculate amount-based risk
 */
function calculateAmountRisk(amount) {
  const threshold = config.fraudDetection.rules.amountThreshold;
  const multiplier = config.fraudDetection.rules.amountMultiplier;

  if (amount <= threshold) {
    return {
      score: 0,
      details: 'Amount below threshold'
    };
  }

  const riskScore = Math.min(100, ((amount - threshold) / threshold) * multiplier * 10);
  return {
    score: Math.round(riskScore),
    details: `Amount ${amount} exceeds threshold ${threshold}`
  };
}

/**
 * Calculate frequency-based risk
 */
async function calculateFrequencyRisk(transaction) {
  const Transaction = Parse.Object.extend('Transaction');
  const query = new Parse.Query(Transaction);

  const userId = transaction.get('userId');
  const frequencyThreshold = config.fraudDetection.rules.frequencyThreshold;
  const frequencyWindow = config.fraudDetection.rules.frequencyWindow;

  query.equalTo('userId', userId);
  query.greaterThanOrEqualTo('createdAt', new Date(Date.now() - frequencyWindow * 1000));

  const results = await query.find({ useMasterKey: true });
  const count = results.length;

  if (count <= frequencyThreshold) {
    return {
      score: 0,
      details: `Transaction frequency ${count} within normal range`
    };
  }

  const riskScore = Math.min(100, ((count - frequencyThreshold) / frequencyThreshold) * 
    config.fraudDetection.rules.frequencyMultiplier * 20);

  return {
    score: Math.round(riskScore),
    details: `High transaction frequency: ${count} transactions in last ${frequencyWindow} seconds`
  };
}

/**
 * Calculate pattern-based risk
 */
async function calculatePatternRisk(transaction) {
  const Transaction = Parse.Object.extend('Transaction');
  const query = new Parse.Query(Transaction);

  const userId = transaction.get('userId');
  const amount = transaction.get('amount');

  query.equalTo('userId', userId);
  query.limit(20);
  query.descending('createdAt');

  const results = await query.find({ useMasterKey: true });

  if (results.length < 5) {
    return {
      score: 0,
      details: 'Insufficient transaction history for pattern analysis'
    };
  }

  // Check for suspicious patterns
  const amounts = results.map(t => t.get('amount'));
  const avgAmount = amounts.reduce((a, b) => a + b, 0) / amounts.length;
  const deviation = Math.abs(amount - avgAmount) / avgAmount;

  if (deviation > 2) {
    return {
      score: 60,
      details: `Transaction amount significantly deviates from user's average`
    };
  }

  // Check for round numbers (common in money laundering)
  if (amount % 10000 === 0 || amount % 5000 === 0) {
    return {
      score: 40,
      details: 'Round number transaction - potential structuring'
    };
  }

  return {
    score: 0,
    details: 'No suspicious patterns detected'
  };
}

/**
 * Calculate location-based risk
 */
async function calculateLocationRisk(transaction) {
  const metadata = transaction.get('metadata') || {};
  const location = metadata.location;

  if (!location) {
    return {
      score: 10,
      details: 'No location information available'
    };
  }

  // Check against high-risk jurisdictions
  const highRiskCountries = ['XX', 'YY', 'ZZ']; // Replace with actual high-risk country codes

  if (highRiskCountries.includes(location.countryCode)) {
    return {
      score: 80,
      details: `Transaction from high-risk jurisdiction: ${location.countryCode}`
    };
  }

  // Check for rapid location changes
  const Transaction = Parse.Object.extend('Transaction');
  const query = new Parse.Query(Transaction);

  query.equalTo('userId', transaction.get('userId'));
  query.limit(5);
  query.descending('createdAt');

  const results = await query.find({ useMasterKey: true });

  if (results.length > 0) {
    const lastTransaction = results[0];
    const lastLocation = lastTransaction.get('metadata')?.location;

    if (lastLocation && lastLocation.countryCode !== location.countryCode) {
      return {
        score: 50,
        details: 'Rapid change in transaction location'
      };
    }
  }

  return {
    score: 0,
    details: 'Location risk assessment normal'
  };
}

/**
 * Calculate velocity-based risk
 */
async function calculateVelocityRisk(transaction) {
  const Transaction = Parse.Object.extend('Transaction');
  const query = new Parse.Query(Transaction);

  const userId = transaction.get('userId');
  const velocityThreshold = config.fraudDetection.rules.velocityThreshold;

  query.equalTo('userId', userId);
  query.greaterThanOrEqualTo('createdAt', new Date(Date.now() - 60000)); // Last minute

  const results = await query.find({ useMasterKey: true });
  const count = results.length;

  if (count <= velocityThreshold) {
    return {
      score: 0,
      details: `Transaction velocity ${count} within normal range`
    };
  }

  const riskScore = Math.min(100, ((count - velocityThreshold) / velocityThreshold) * 
    config.fraudDetection.rules.velocityMultiplier * 25);

  return {
    score: Math.round(riskScore),
    details: `High transaction velocity: ${count} transactions in last minute`
  };
}

/**
 * Calculate customer risk profile
 */
async function calculateCustomerRisk(transaction) {
  const userId = transaction.get('userId');

  // Check user's risk profile
  const userQuery = new Parse.Query(Parse.User);
  const user = await userQuery.get(userId, { useMasterKey: true });

  if (!user) {
    return {
      score: 50,
      details: 'User not found'
    };
  }

  const userRiskLevel = user.get('riskLevel') || 'low';

  const riskScores = {
    low: 0,
    medium: 25,
    high: 50,
    critical: 75
  };

  return {
    score: riskScores[userRiskLevel] || 0,
    details: `Customer risk level: ${userRiskLevel}`
  };
}

/**
 * Check against sanctions lists
 */
async function checkSanctions(transaction) {
  const userId = transaction.get('userId');

  // Check user's name against sanctions lists
  const userQuery = new Parse.Query(Parse.User);
  const user = await userQuery.get(userId, { useMasterKey: true });

  if (!user) {
    return {
      score: 50,
      details: 'User not found'
    };
  }

  const firstName = user.get('firstName') || '';
  const lastName = user.get('lastName') || '';
  const fullName = `${firstName} ${lastName}`.toLowerCase();

  // Check against sanctions list (in real implementation, this would query actual sanctions databases)
  const sanctionsList = [
    'sanctioned person 1',
    'sanctioned person 2'
  ];

  const isSanctioned = sanctionsList.some(name => fullName.includes(name.toLowerCase()));

  if (isSanctioned) {
    return {
      score: 100,
      details: 'User appears on sanctions list'
    };
  }

  return {
    score: 0,
    details: 'No sanctions match found'
  };
}

/**
 * Check against PEP (Politically Exposed Persons) list
 */
async function checkPEP(transaction) {
  const userId = transaction.get('userId');

  // Check user's name against PEP lists
  const userQuery = new Parse.Query(Parse.User);
  const user = await userQuery.get(userId, { useMasterKey: true });

  if (!user) {
    return {
      score: 50,
      details: 'User not found'
    };
  }

  const firstName = user.get('firstName') || '';
  const lastName = user.get('lastName') || '';
  const fullName = `${firstName} ${lastName}`.toLowerCase();

  // Check against PEP list (in real implementation, this would query actual PEP databases)
  const pepList = [
    'politician 1',
    'politician 2'
  ];

  const isPEP = pepList.some(name => fullName.includes(name.toLowerCase()));

  if (isPEP) {
    return {
      score: 60,
      details: 'User appears on PEP list'
    };
  }

  return {
    score: 0,
    details: 'No PEP match found'
  };
}

/**
 * Calculate overall risk score from risk factors
 */
function calculateOverallRiskScore(riskFactors) {
  const weights = {
    amountRisk: 0.2,
    frequencyRisk: 0.15,
    patternRisk: 0.15,
    locationRisk: 0.1,
    velocityRisk: 0.1,
    customerRisk: 0.1,
    sanctionsRisk: 0.15,
    pepRisk: 0.05
  };

  let totalScore = 0;

  for (const [factor, data] of Object.entries(riskFactors)) {
    if (weights[factor] && data.score) {
      totalScore += data.score * weights[factor];
    }
  }

  return Math.min(100, Math.round(totalScore));
}

/**
 * Create AML alert
 */
async function createAMLAlert(transaction, riskScore, riskFactors, user) {
  const Alert = Parse.Object.extend('Alert');
  const alert = new Alert();

  alert.set('type', 'aml');
  alert.set('severity', getSeverityFromRiskScore(riskScore));
  alert.set('title', `AML Alert - Transaction ${transaction.id}`);
  alert.set('description', `Transaction flagged for potential money laundering with risk score ${riskScore}`);
  alert.set('transactionId', transaction.id);
  alert.set('userId', transaction.get('userId'));
  alert.set('isResolved', false);
  alert.set('riskScore', riskScore);
  alert.set('riskFactors', riskFactors);
  alert.set('alertedBy', user.id);

  await alert.save(null, { useMasterKey: true });

  return alert;
}

/**
 * Get severity level from risk score
 */
function getSeverityFromRiskScore(riskScore) {
  if (riskScore >= config.fraudDetection.thresholds.critical) {
    return 'critical';
  } else if (riskScore >= config.fraudDetection.thresholds.high) {
    return 'high';
  } else if (riskScore >= config.fraudDetection.thresholds.medium) {
    return 'medium';
  } else {
    return 'low';
  }
}

/**
 * Batch analyze transactions for AML risks
 */
Parse.Cloud.define('batchAnalyzeAMLTransactions', async (request) => {
  const { transactionIds } = request.params;
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!transactionIds || !Array.isArray(transactionIds)) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Transaction IDs array is required');
  }

  const results = [];

  for (const transactionId of transactionIds) {
    try {
      const result = await Parse.Cloud.run('analyzeAMLTransaction', { transactionId });
      results.push({
        transactionId,
        success: true,
        data: result
      });
    } catch (error) {
      results.push({
        transactionId,
        success: false,
        error: error.message
      });
    }
  }

  // Create audit log
  const AuditLog = Parse.Object.extend('AuditLog');
  const auditLog = new AuditLog();
  auditLog.set('action', 'AML_BATCH_ANALYSIS');
  auditLog.set('userId', user.id);
  auditLog.set('userEmail', user.getEmail());
  auditLog.set('details', {
    transactionCount: transactionIds.length,
    successCount: results.filter(r => r.success).length,
    failureCount: results.filter(r => !r.success).length
  });
  await auditLog.save(null, { useMasterKey: true });

  return results;
});

/**
 * Get AML statistics
 */
Parse.Cloud.define('getAMLStats', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const Transaction = Parse.Object.extend('Transaction');
    const Alert = Parse.Object.extend('Alert');

    // Get transaction stats
    const transactionQuery = new Parse.Query(Transaction);
    transactionQuery.greaterThanOrEqualTo('amlAnalyzedAt', new Date(Date.now() - 86400000)); // Last 24 hours
    const analyzedTransactions = await transactionQuery.find({ useMasterKey: true });

    const highRiskTransactions = analyzedTransactions.filter(t => 
      (t.get('amlRiskScore') || 0) >= config.fraudDetection.thresholds.high
    );

    // Get alert stats
    const alertQuery = new Parse.Query(Alert);
    alertQuery.equalTo('type', 'aml');
    alertQuery.greaterThanOrEqualTo('createdAt', new Date(Date.now() - 86400000)); // Last 24 hours
    const amlAlerts = await alertQuery.find({ useMasterKey: true });

    const unresolvedAlerts = amlAlerts.filter(a => !a.get('isResolved'));

    return {
      analyzedTransactions: analyzedTransactions.length,
      highRiskTransactions: highRiskTransactions.length,
      totalAlerts: amlAlerts.length,
      unresolvedAlerts: unresolvedAlerts.length,
      averageRiskScore: analyzedTransactions.length > 0 
        ? analyzedTransactions.reduce((sum, t) => sum + (t.get('amlRiskScore') || 0), 0) / analyzedTransactions.length
        : 0
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

module.exports = {
  calculateAMLRiskFactors,
  calculateOverallRiskScore,
  createAMLAlert
};
