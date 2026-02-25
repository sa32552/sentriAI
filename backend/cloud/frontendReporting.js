const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Frontend Reporting

/**
 * Get dashboard statistics
 */
Parse.Cloud.define('getDashboardStats', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const stats = {
      timestamp: new Date(),
      overview: await getOverviewStats(),
      transactions: await getTransactionStats(),
      alerts: await getAlertStats(),
      cases: await getCaseStats(),
      compliance: await getComplianceStats()
    };

    return stats;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get overview statistics
 */
async function getOverviewStats() {
  try {
    const Transaction = Parse.Object.extend('Transaction');
    const Alert = Parse.Object.extend('Alert');
    const Case = Parse.Object.extend('Case');

    const [transactionCount, alertCount, caseCount] = await Promise.all([
      new Parse.Query(Transaction).count({ useMasterKey: true }),
      new Parse.Query(Alert).equalTo('isResolved', false).count({ useMasterKey: true }),
      new Parse.Query(Case).equalTo('status', 'open').count({ useMasterKey: true })
    ]);

    return {
      totalTransactions: transactionCount,
      pendingAlerts: alertCount,
      openCases: caseCount,
      systemHealth: 'healthy'
    };
  } catch (error) {
    return {
      error: `Failed to get overview stats: ${error.message}`
    };
  }
}

/**
 * Get transaction statistics
 */
async function getTransactionStats() {
  try {
    const Transaction = Parse.Object.extend('Transaction');
    const query = new Parse.Query(Transaction);

    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [transactionsLastDay, transactionsLastWeek, transactionsLastMonth, allTransactions] = await Promise.all([
      query.clone().greaterThanOrEqualTo('createdAt', oneDayAgo).find({ useMasterKey: true }),
      query.clone().greaterThanOrEqualTo('createdAt', oneWeekAgo).find({ useMasterKey: true }),
      query.clone().greaterThanOrEqualTo('createdAt', oneMonthAgo).find({ useMasterKey: true }),
      query.limit(1000).find({ useMasterKey: true })
    ]);

    // Calculate statistics
    const stats = {
      last24Hours: {
        count: transactionsLastDay.length,
        totalAmount: transactionsLastDay.reduce((sum, t) => sum + t.get('amount'), 0),
        avgAmount: transactionsLastDay.length > 0 ? 
          transactionsLastDay.reduce((sum, t) => sum + t.get('amount'), 0) / transactionsLastDay.length : 0
      },
      last7Days: {
        count: transactionsLastWeek.length,
        totalAmount: transactionsLastWeek.reduce((sum, t) => sum + t.get('amount'), 0),
        avgAmount: transactionsLastWeek.length > 0 ? 
          transactionsLastWeek.reduce((sum, t) => sum + t.get('amount'), 0) / transactionsLastWeek.length : 0
      },
      last30Days: {
        count: transactionsLastMonth.length,
        totalAmount: transactionsLastMonth.reduce((sum, t) => sum + t.get('amount'), 0),
        avgAmount: transactionsLastMonth.length > 0 ? 
          transactionsLastMonth.reduce((sum, t) => sum + t.get('amount'), 0) / transactionsLastMonth.length : 0
      },
      byStatus: {},
      byRiskLevel: {}
    };

    // Calculate by status
    for (const transaction of allTransactions) {
      const status = transaction.get('status');
      stats.byStatus[status] = (stats.byStatus[status] || 0) + 1;
    }

    // Calculate by risk level
    for (const transaction of allTransactions) {
      const riskScore = transaction.get('amlRiskScore') || 0;
      let riskLevel = 'low';
      if (riskScore >= 75) riskLevel = 'critical';
      else if (riskScore >= 50) riskLevel = 'high';
      else if (riskScore >= 25) riskLevel = 'medium';

      stats.byRiskLevel[riskLevel] = (stats.byRiskLevel[riskLevel] || 0) + 1;
    }

    return stats;
  } catch (error) {
    return {
      error: `Failed to get transaction stats: ${error.message}`
    };
  }
}

/**
 * Get alert statistics
 */
async function getAlertStats() {
  try {
    const Alert = Parse.Object.extend('Alert');
    const query = new Parse.Query(Alert);

    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [alertsLastDay, alertsLastWeek, allAlerts] = await Promise.all([
      query.clone().greaterThanOrEqualTo('createdAt', oneDayAgo).find({ useMasterKey: true }),
      query.clone().greaterThanOrEqualTo('createdAt', oneWeekAgo).find({ useMasterKey: true }),
      query.limit(1000).find({ useMasterKey: true })
    ]);

    const stats = {
      last24Hours: {
        total: alertsLastDay.length,
        critical: alertsLastDay.filter(a => a.get('severity') === 'critical').length,
        high: alertsLastDay.filter(a => a.get('severity') === 'high').length,
        medium: alertsLastDay.filter(a => a.get('severity') === 'medium').length,
        low: alertsLastDay.filter(a => a.get('severity') === 'low').length
      },
      last7Days: {
        total: alertsLastWeek.length,
        critical: alertsLastWeek.filter(a => a.get('severity') === 'critical').length,
        high: alertsLastWeek.filter(a => a.get('severity') === 'high').length,
        medium: alertsLastWeek.filter(a => a.get('severity') === 'medium').length,
        low: alertsLastWeek.filter(a => a.get('severity') === 'low').length
      },
      byType: {},
      bySeverity: {},
      byStatus: {
        open: allAlerts.filter(a => !a.get('isResolved')).length,
        resolved: allAlerts.filter(a => a.get('isResolved')).length
      }
    };

    // Calculate by type
    for (const alert of allAlerts) {
      const type = alert.get('type');
      stats.byType[type] = (stats.byType[type] || 0) + 1;
    }

    // Calculate by severity
    for (const alert of allAlerts) {
      const severity = alert.get('severity');
      stats.bySeverity[severity] = (stats.bySeverity[severity] || 0) + 1;
    }

    return stats;
  } catch (error) {
    return {
      error: `Failed to get alert stats: ${error.message}`
    };
  }
}

/**
 * Get case statistics
 */
async function getCaseStats() {
  try {
    const Case = Parse.Object.extend('Case');
    const query = new Parse.Query(Case);

    const now = new Date();
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [casesLastWeek, casesLastMonth, allCases] = await Promise.all([
      query.clone().greaterThanOrEqualTo('createdAt', oneWeekAgo).find({ useMasterKey: true }),
      query.clone().greaterThanOrEqualTo('createdAt', oneMonthAgo).find({ useMasterKey: true }),
      query.limit(1000).find({ useMasterKey: true })
    ]);

    const stats = {
      last7Days: {
        total: casesLastWeek.length,
        opened: casesLastWeek.filter(c => c.get('status') === 'open').length,
        closed: casesLastWeek.filter(c => c.get('status') === 'closed').length
      },
      last30Days: {
        total: casesLastMonth.length,
        opened: casesLastMonth.filter(c => c.get('status') === 'open').length,
        closed: casesLastMonth.filter(c => c.get('status') === 'closed').length
      },
      byStatus: {},
      byPriority: {},
      byType: {},
      avgResolutionTime: 0
    };

    // Calculate by status
    for (const caseRecord of allCases) {
      const status = caseRecord.get('status');
      stats.byStatus[status] = (stats.byStatus[status] || 0) + 1;
    }

    // Calculate by priority
    for (const caseRecord of allCases) {
      const priority = caseRecord.get('priority');
      stats.byPriority[priority] = (stats.byPriority[priority] || 0) + 1;
    }

    // Calculate by type
    for (const caseRecord of allCases) {
      const caseType = caseRecord.get('caseType');
      stats.byType[caseType] = (stats.byType[caseType] || 0) + 1;
    }

    // Calculate average resolution time
    const closedCases = allCases.filter(c => c.get('status') === 'closed' && c.get('closedAt'));
    if (closedCases.length > 0) {
      const totalResolutionTime = closedCases.reduce((sum, c) => {
        const createdAt = new Date(c.get('createdAt')).getTime();
        const closedAt = new Date(c.get('closedAt')).getTime();
        return sum + (closedAt - createdAt);
      }, 0);
      stats.avgResolutionTime = totalResolutionTime / closedCases.length;
    }

    return stats;
  } catch (error) {
    return {
      error: `Failed to get case stats: ${error.message}`
    };
  }
}

/**
 * Get compliance statistics
 */
async function getComplianceStats() {
  try {
    const now = new Date();
    const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [amlChecks, kycChecks, sanctionsChecks, pepChecks] = await Promise.all([
      getAMLComplianceChecks(oneMonthAgo),
      getKYCComplianceChecks(oneMonthAgo),
      getSanctionsComplianceChecks(oneMonthAgo),
      getPEPComplianceChecks(oneMonthAgo)
    ]);

    return {
      aml: amlChecks,
      kyc: kycChecks,
      sanctions: sanctionsChecks,
      pep: pepChecks,
      overallComplianceScore: calculateOverallComplianceScore(
        amlChecks,
        kycChecks,
        sanctionsChecks,
        pepChecks
      )
    };
  } catch (error) {
    return {
      error: AML compliance checks: ${error.message}`
    };
  }
}

/**
 * Get AML compliance checks
 */
async function getAMLComplianceChecks(since) {
  try {
    const Transaction = Parse.Object.extend('Transaction');
    const query = new Parse.Query(Transaction);

    query.greaterThanOrEqualTo('createdAt', since);
    const transactions = await query.find({ useMasterKey: true });

    const highRiskTransactions = transactions.filter(t => (t.get('amlRiskScore') || 0) >= 75);

    return {
      totalChecks: transactions.length,
      highRiskCount: highRiskTransactions.length,
      highRiskPercentage: transactions.length > 0 ? 
        (highRiskTransactions.length / transactions.length) * 100 : 0,
      avgRiskScore: transactions.length > 0 ? 
        transactions.reduce((sum, t) => sum + (t.get('amlRiskScore') || 0), 0) / transactions.length : 0
    };
  } catch (error) {
    return {
      error: `Failed to get AML compliance checks: ${error.message}`
    };
  }
}

/**
 * Get KYC compliance checks
 */
async function getKYCComplianceChecks(since) {
  try {
    const KYCVerification = Parse.Object.extend('KYCVerification');
    const query = new Parse.Query(KYCVerification);

    query.greaterThanOrEqualTo('createdAt', since);
    const verifications = await query.find({ useMasterKey: true });

    return {
      totalChecks: verifications.length,
      passed: verifications.filter(v => v.get('status') === 'approved').length,
      failed: verifications.filter(v => v.get('status') === 'rejected').length,
      pending: verifications.filter(v => v.get('status') === 'pending').length,
      passRate: verifications.length > 0 ? 
        (verifications.filter(v => v.get('status') === 'approved').length / verifications.length) * 100 : 0
    };
  } catch (error) {
    return {
      error: `Failed to get KYC compliance checks: ${error.message}`
    };
  }
}

/**
 * Get sanctions compliance checks
 */
async function getSanctionsComplianceChecks(since) {
  try {
    const SanctionsCheck = Parse.Object.extend('SanctionsCheck');
    const query = new Parse.Query(SanctionsCheck);

    query.greaterThanOrEqualTo('createdAt', since);
    const checks = await query.find({ useMasterKey: true });

    return {
      totalChecks: checks.length,
      matches: checks.filter(c => c.get('isMatch')).length,
      noMatch: checks.filter(c => !c.get('isMatch')).length,
      matchRate: checks.length > 0 ? 
        (checks.filter(c => c.get('isMatch')).length / checks.length) * 100 : 0
    };
  } catch (error) {
    return {
      error: `Failed to get sanctions compliance checks: ${error.message}`
    };
  }
}

/**
 * Get PEP compliance checks
 */
async function getPEPComplianceChecks(since) {
  try {
    const PEPCheck = Parse.Object.extend('PEPCheck');
    const query = new Parse.Query(PEPCheck);

    query.greaterThanOrEqualTo('createdAt', since);
    const checks = await query.find({ useMasterKey: true });

    return {
      totalChecks: checks.length,
      matches: checks.filter(c => c.get('isMatch')).length,
      noMatch: checks.filter(c => !c.get('isMatch')).length,
      matchRate: checks.length > 0 ? 
        (checks.filter(c => c.get('isMatch')).length / checks.length) * 100 : 0
    };
  } catch (error) {
    return {
      error: `Failed to get PEP compliance checks: ${error.message}`
    };
  }
}

/**
 * Calculate overall compliance score
 */
function calculateOverallComplianceScore(aml, kyc, sanctions, pep) {
  const amlScore = 100 - (aml.highRiskPercentage || 0);
  const kycScore = kyc.passRate || 0;
  const sanctionsScore = 100 - (sanctions.matchRate || 0);
  const pepScore = 100 - (pep.matchRate || 0);

  return Math.round((amlScore + kycScore + sanctionsScore + pepScore) / 4);
}
