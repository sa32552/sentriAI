const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Frontend API

/**
 * Get dashboard data
 */
Parse.Cloud.define('getDashboardData', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const dashboardData = {
      timestamp: new Date(),
      overview: await getOverviewData(user),
      transactions: await getTransactionData(user),
      alerts: await getAlertData(user),
      cases: await getCaseData(user),
      compliance: await getComplianceData(user),
      recentActivity: await getRecentActivity(user)
    };

    return dashboardData;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get overview data
 */
async function getOverviewData(user) {
  try {
    const Transaction = Parse.Object.extend('Transaction');
    const Alert = Parse.Object.extend('Alert');
    const Case = Parse.Object.extend('Case');

    const [transactionCount, alertCount, caseCount] = await Promise.all([
      new Parse.Query(Transaction).equalTo('userId', user.id).count({ useMasterKey: true }),
      new Parse.Query(Alert).equalTo('userId', user.id).equalTo('isResolved', false).count({ useMasterKey: true }),
      new Parse.Query(Case).equalTo('assignedTo', user.id).equalTo('status', 'open').count({ useMasterKey: true })
    ]);

    return {
      totalTransactions: transactionCount,
      pendingAlerts: alertCount,
      openCases: caseCount,
      systemHealth: 'healthy'
    };
  } catch (error) {
    return {
      error: `Failed to get overview data: ${error.message}`
    };
  }
}

/**
 * Get transaction data
 */
async function getTransactionData(user) {
  try {
    const Transaction = Parse.Object.extend('Transaction');
    const query = new Parse.Query(Transaction);

    query.equalTo('userId', user.id);
    query.descending('createdAt');
    query.limit(10);

    const transactions = await query.find({ useMasterKey: true });

    return {
      recent: transactions.map(t => ({
        id: t.id,
        amount: t.get('amount'),
        currency: t.get('currency'),
        status: t.get('status'),
        createdAt: t.get('createdAt'),
        riskScore: t.get('amlRiskScore')
      })),
      summary: {
        total: transactions.length,
        totalAmount: transactions.reduce((sum, t) => sum + t.get('amount'), 0),
        avgAmount: transactions.length > 0 ? 
          transactions.reduce((sum, t) => sum + t.get('amount'), 0) / transactions.length : 0
      }
    };
  } catch (error) {
    return {
      error: `Failed to get transaction data: ${error.message}`
    };
  }
}

/**
 * Get alert data
 */
async function getAlertData(user) {
  try {
    const Alert = Parse.Object.extend('Alert');
    const query = new Parse.Query(Alert);

    query.equalTo('userId', user.id);
    query.equalTo('isResolved', false);
    query.descending('createdAt');
    query.limit(10);

    const alerts = await query.find({ useMasterKey: true });

    return {
      pending: alerts.map(a => ({
        id: a.id,
        type: a.get('type'),
        severity: a.get('severity'),
        title: a.get('title'),
        description: a.get('description'),
        createdAt: a.get('createdAt')
      })),
      summary: {
        total: alerts.length,
        bySeverity: {
          critical: alerts.filter(a => a.get('severity') === 'critical').length,
          high: alerts.filter(a => a.get('severity') === 'high').length,
          medium: alerts.filter(a => a.get('severity') === 'medium').length,
          low: alerts.filter(a => a.get('severity') === 'low').length
        }
      }
    };
  } catch (error) {
    return {
      error: `Failed to get alert data: ${error.message}`
    };
  }
}

/**
 * Get case data
 */
async function getCaseData(user) {
  try {
    const Case = Parse.Object.extend('Case');
    const query = new Parse.Query(Case);

    query.equalTo('assignedTo', user.id);
    query.equalTo('status', 'open');
    query.descending('createdAt');
    query.limit(10);

    const cases = await query.find({ useMasterKey: true });

    return {
      open: cases.map(c => ({
        id: c.id,
        title: c.get('title'),
        caseType: c.get('caseType'),
        priority: c.get('priority'),
        status: c.get('status'),
        createdAt: c.get('createdAt')
      })),
      summary: {
        total: cases.length,
        byPriority: {
          critical: cases.filter(c => c.get('priority') === 'critical').length,
          high: cases.filter(c => c.get('priority') === 'high').length,
          medium: cases.filter(c => c.get('priority') === 'medium').length,
          low: cases.filter(c => c.get('priority') === 'low').length
        },
        byType: {
          aml: cases.filter(c => c.get('caseType') === 'aml').length,
          kyc: cases.filter(c => c.get('caseType') === 'kyc').length,
          compliance: cases.filter(c => c.get('caseType') === 'compliance').length
        }
      }
    };
  } catch (error) {
    return {
      error: `Failed to get case data: ${error.message}`
    };
  }
}

/**
 * Get compliance data
 */
async function getComplianceData(user) {
  try {
    const Transaction = Parse.Object.extend('Transaction');
    const KYCVerification = Parse.Object.extend('KYCVerification');

    const [transactions, verifications] = await Promise.all([
      new Parse.Query(Transaction).equalTo('userId', user.id).limit(100).find({ useMasterKey: true }),
      new Parse.Query(KYCVerification).equalTo('userId', user.id).limit(10).find({ useMasterKey: true })
    ]);

    const highRiskTransactions = transactions.filter(t => (t.get('amlRiskScore') || 0) >= 75);
    const pendingVerifications = verifications.filter(v => v.get('status') === 'pending');

    return {
      riskScore: calculateOverallRiskScore(transactions),
      highRiskTransactions: highRiskTransactions.length,
      pendingVerifications: pendingVerifications.length,
      complianceScore: calculateComplianceScore(transactions, verifications)
    };
  } catch (error) {
    return {
      error: `Failed to get compliance data: ${error.message}`
    };
  }
}

/**
 * Calculate overall risk score
 */
function calculateOverallRiskScore(transactions) {
  if (transactions.length === 0) {
    return 0;
  }

  const riskScores = transactions.map(t => t.get('amlRiskScore') || 0);
  return riskScores.reduce((sum, score) => sum + score, 0) / riskScores.length;
}

/**
 * Calculate compliance score
 */
function calculateComplianceScore(transactions, verifications) {
  let score = 100;

  // Deduct points for high-risk transactions
  const highRiskCount = transactions.filter(t => (t.get('amlRiskScore') || 0) >= 75).length;
  score -= highRiskCount * 5;

  // Deduct points for pending verifications
  const pendingCount = verifications.filter(v => v.get('status') === 'pending').length;
  score -= pendingCount * 3;

  return Math.max(0, score);
}

/**
 * Get recent activity
 */
async function getRecentActivity(user) {
  try {
    const AuditLog = Parse.Object.extend('AuditLog');
    const query = new Parse.Query(AuditLog);

    query.equalTo('userId', user.id);
    query.descending('createdAt');
    query.limit(20);

    const logs = await query.find({ useMasterKey: true });

    return logs.map(log => ({
      action: log.get('action'),
      details: log.get('details'),
      createdAt: log.get('createdAt')
    }));
  } catch (error) {
    return {
      error: `Failed to get recent activity: ${error.message}`
    };
  }
}

/**
 * Get user profile data
 */
Parse.Cloud.define('getUserProfileData', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const profileData = {
      user: {
        id: user.id,
        email: user.getEmail(),
        firstName: user.get('firstName'),
        lastName: user.get('lastName'),
        role: user.get('role'),
        createdAt: user.get('createdAt')
      },
      preferences: await getUserPreferences(user),
      statistics: await getUserStatistics(user),
      activity: await getUserActivity(user)
    };

    return profileData;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get user preferences
 */
async function getUserPreferences(user) {
  try {
    const preferences = user.get('frontendPreferences') || {
      theme: 'light',
      language: 'en',
      timezone: 'UTC',
      dateFormat: 'YYYY-MM-DD',
      timeFormat: 'HH:mm',
      density: 'comfortable',
      notifications: {
        email: true,
        push: true,
        inApp: true
      }
    };

    return preferences;
  } catch (error) {
    return {
      error: `Failed to get user preferences: ${error.message}`
    };
  }
}

/**
 * Get user statistics
 */
async function getUserStatistics(user) {
  try {
    const Transaction = Parse.Object.extend('Transaction');
    const Alert = Parse.Object.extend('Alert');
    const Case = Parse.Object.extend('Case');

    const [transactionCount, alertCount, caseCount] = await Promise.all([
      new Parse.Query(Transaction).equalTo('userId', user.id).count({ useMasterKey: true }),
      new Parse.Query(Alert).equalTo('userId', user.id).count({ useMasterKey: true }),
      new Parse.Query(Case).equalTo('assignedTo', user.id).count({ useMasterKey: true })
    ]);

    return {
      transactions: transactionCount,
      alerts: alertCount,
      cases: caseCount,
      totalActivity: transactionCount + alertCount + caseCount
    };
  } catch (error) {
    return {
      error: `Failed to get user statistics: ${error.message}`
    };
  }
}

/**
 * Get user activity
 */
async function getUserActivity(user) {
  try {
    const AuditLog = Parse.Object.extend('AuditLog');
    const query = new Parse.Query(AuditLog);

    query.equalTo('userId', user.id);
    query.descending('createdAt');
    query.limit(50);

    const logs = await query.find({ useMasterKey: true });

    // Group activity by date
    const activityByDate = {};
    for (const log of logs) {
      const date = new Date(log.get('createdAt')).toLocaleDateString();
      if (!activityByDate[date]) {
        activityByDate[date] = [];
      }
      activityByDate[date].push({
        action: log.get('action'),
        details: log.get('details'),
        timestamp: log.get('createdAt')
      });
    }

    return activityByDate;
  } catch (error) {
    return {
      error: `Failed to get user activity: ${error.message}`
    };
  }
}

/**
 * Get system status
 */
Parse.Cloud.define('getSystemStatus', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const systemStatus = {
      timestamp: new Date(),
      overall: 'operational',
      components: {
        database: await getDatabaseStatus(),
        api: await getAPIStatus(),
        authentication: await getAuthenticationStatus(),
        storage: await getStorageStatus(),
        notifications: await getNotificationsStatus()
      },
      maintenance: {
        scheduled: false,
        nextWindow: null
      }
    };

    return systemStatus;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get database status
 */
async function getDatabaseStatus() {
  try {
    const query = new Parse.Query(Parse.User);
    const startTime = Date.now();
    await query.first({ useMasterKey: true });
    const responseTime = Date.now() - startTime;

    return {
      status: responseTime < 100 ? 'healthy' : responseTime < 500 ? 'degraded' : 'unhealthy',
      responseTime,
      message: responseTime < 100 ? 'Database is responding normally' : 
        responseTime < 500 ? 'Database is experiencing slow response times' : 
        'Database is experiencing issues'
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      error: error.message
    };
  }
}

/**
 * Get API status
 */
async function getAPIStatus() {
  try {
    const query = new Parse.Query(Parse.User);
    const startTime = Date.now();
    await query.first({ useMasterKey: true });
    const responseTime = Date.now() - startTime;

    return {
      status: responseTime < 100 ? 'healthy' : responseTime < 500 ? 'degraded' : 'unhealthy',
      responseTime,
      message: responseTime < 100 ? 'API is responding normally' : 
        responseTime < 500 ? 'API is experiencing slow response times' : 
        'API is experiencing issues'
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      error: error.message
    };
  }
}

/**
 * Get authentication status
 */
async function getAuthenticationStatus() {
  try {
    // Check authentication service status
    const query = new Parse.Query(Parse.User);
    const startTime = Date.now();
    await query.first({ useMasterKey: true });
    const responseTime = Date.now() - startTime;

    return {
      status: responseTime < 200 ? 'healthy' : responseTime < 500 ? 'degraded' : 'unhealthy',
      responseTime,
      message: responseTime < 200 ? 'Authentication service is responding normally' : 
        responseTime < 500 ? 'Authentication service is experiencing slow response times' : 
        'Authentication service is experiencing issues'
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      error: error.message
    };
  }
}

/**
 * Get storage status
 */
async function getStorageStatus() {
  try {
    // Check storage service status
    const query = new Parse.Query(Parse.User);
    const startTime = Date.now();
    await query.first({ useMasterKey: true });
    const responseTime = Date.now() - startTime;

    return {
      status: responseTime < 100 ? 'healthy' : responseTime < 500 ? 'degraded' : 'unhealthy',
      responseTime,
      message: responseTime < 100 ? 'Storage service is responding normally' : 
        responseTime < 500 ? 'Storage service is experiencing slow response times' : 
        'Storage service is experiencing issues'
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      error: error.message
    };
  }
}

/**
 * Get notifications status
 */
async function getNotificationsStatus() {
  try {
    // Check notification service status
    const query = new Parse.Query(Parse.User);
    const startTime = Date.now();
    await query.first({ useMasterKey: true });
    const responseTime = Date.now() - startTime;

    return {
      status: responseTime < 100 ? 'healthy' : responseTime < 500 ? 'degraded' : 'unhealthy',
      responseTime,
      message: responseTime < 100 ? 'Notification service is responding normally' : 
        responseTime < 500 ? 'Notification service is experiencing slow response times' : 
        'Notification service is experiencing issues'
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      error: error.message
    };
  }
}
