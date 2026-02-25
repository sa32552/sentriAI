const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Predictive Analytics with ML

/**
 * Predict future transaction risk
 */
Parse.Cloud.define('predictTransactionRisk', async (request) => {
  const user = request.user;
  const { userId, timeframe } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to predict risks');
  }

  if (!userId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'User ID is required');
  }

  try {
    const prediction = await generateRiskPrediction(userId, timeframe);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'RISK_PREDICTION_GENERATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      targetUserId: userId,
      timeframe,
      prediction
    });
    await auditLog.save(null, { useMasterKey: true });

    return prediction;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Generate risk prediction
 */
async function generateRiskPrediction(userId, timeframe = '30d') {
  // Get user's transaction history
  const Transaction = Parse.Object.extend('Transaction');
  const query = new Parse.Query(Transaction);
  query.equalTo('userId', userId);
  query.limit(1000);
  query.descending('createdAt');

  const transactions = await query.find({ useMasterKey: true });

  if (transactions.length < 10) {
    return {
      riskLevel: 'unknown',
      confidence: 'low',
      message: 'Insufficient transaction history for prediction',
      details: null
    };
  }

  // Analyze transaction patterns
  const patterns = await analyzeTransactionPatterns(transactions);

  // Calculate risk factors
  const riskFactors = {
    transactionVolume: calculateVolumeRisk(transactions),
    transactionFrequency: calculateFrequencyRisk(transactions),
    amountVariability: calculateVariabilityRisk(transactions),
    geographicDistribution: calculateGeographicRisk(transactions),
    temporalPatterns: calculateTemporalRisk(transactions),
    networkConnections: calculateNetworkRisk(userId),
    historicalFraud: calculateHistoricalRisk(userId)
  };

  // Calculate overall risk score
  const riskScore = calculatePredictiveRiskScore(riskFactors);

  // Determine risk level
  let riskLevel = 'low';
  if (riskScore >= 80) {
    riskLevel = 'critical';
  } else if (riskScore >= 60) {
    riskLevel = 'high';
  } else if (riskScore >= 40) {
    riskLevel = 'medium';
  }

  // Generate recommendations
  const recommendations = generateRiskRecommendations(riskLevel, riskFactors);

  return {
    riskLevel,
    riskScore: Math.round(riskScore),
    confidence: calculateConfidence(transactions.length),
    timeframe,
    patterns,
    riskFactors,
    recommendations,
    predictedAt: new Date()
  };
}

/**
 * Analyze transaction patterns
 */
async function analyzeTransactionPatterns(transactions) {
  const patterns = [];

  // Pattern 1: Increasing transaction amounts
  const amountTrend = analyzeAmountTrend(transactions);
  if (amountTrend.trend === 'increasing' && amountTrend.rate > 0.2) {
    patterns.push({
      type: 'increasing_amounts',
      severity: 'medium',
      description: 'Transaction amounts are increasing over time',
      details: amountTrend
    });
  }

  // Pattern 2: Regular intervals
  const intervalPattern = analyzeIntervalPattern(transactions);
  if (intervalPattern.regular) {
    patterns.push({
      type: 'regular_intervals',
      severity: 'low',
      description: 'Transactions occur at regular intervals',
      details: intervalPattern
    });
  }

  // Pattern 3: Round numbers
  const roundNumberPattern = analyzeRoundNumberPattern(transactions);
  if (roundNumberPattern.frequency > 0.3) {
    patterns.push({
      type: 'round_numbers',
      severity: 'medium',
      description: 'High frequency of round number transactions',
      details: roundNumberPattern
    });
  }

  // Pattern 4: Geographic clustering
  const geographicPattern = analyzeGeographicPattern(transactions);
  if (geographicPattern.clustered) {
    patterns.push({
      type: 'geographic_clustering',
      severity: 'low',
      description: 'Transactions are geographically clustered',
      details: geographicPattern
    });
  }

  return patterns;
}

/**
 * Analyze amount trend
 */
function analyzeAmountTrend(transactions) {
  if (transactions.length < 5) {
    return { trend: 'unknown', rate: 0 };
  }

  const amounts = transactions.slice(0, 20).map(t => t.get('amount')).reverse();
  const n = amounts.length;

  // Calculate linear regression
  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;

  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += amounts[i];
    sumXY += i * amounts[i];
    sumX2 += i * i;
  }

  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const avgAmount = sumY / n;
  const rate = slope / avgAmount;

  return {
    trend: slope > 0 ? 'increasing' : slope < 0 ? 'decreasing' : 'stable',
    rate: Math.abs(rate),
    slope,
    avgAmount
  };
}

/**
 * Analyze interval pattern
 */
function analyzeIntervalPattern(transactions) {
  if (transactions.length < 5) {
    return { regular: false, interval: null };
  }

  const timestamps = transactions.slice(0, 10).map(t => new Date(t.get('createdAt')).getTime()).reverse();
  const intervals = [];

  for (let i = 1; i < timestamps.length; i++) {
    intervals.push(timestamps[i] - timestamps[i - 1]);
  }

  const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
  const variance = intervals.reduce((sum, interval) => sum + Math.pow(interval - avgInterval, 2), 0) / intervals.length;
  const stdDev = Math.sqrt(variance);

  const coefficientOfVariation = stdDev / avgInterval;

  return {
    regular: coefficientOfVariation < 0.3,
    interval: avgInterval,
    stdDev,
    coefficientOfVariation
  };
}

/**
 * Analyze round number pattern
 */
function analyzeRoundNumberPattern(transactions) {
  const amounts = transactions.map(t => t.get('amount'));
  const roundNumbers = amounts.filter(a => a % 1000 === 0 || a % 500 === 0);

  return {
    frequency: roundNumbers.length / amounts.length,
    count: roundNumbers.length,
    total: amounts.length
  };
}

/**
 * Analyze geographic pattern
 */
function analyzeGeographicPattern(transactions) {
  const locations = transactions
    .map(t => t.get('metadata')?.location)
    .filter(l => l && l.countryCode);

  if (locations.length < 5) {
    return { clustered: false, clusters: [] };
  }

  // Count occurrences of each country
  const countryCounts = {};
  locations.forEach(l => {
    countryCounts[l.countryCode] = (countryCounts[l.countryCode] || 0) + 1;
  });

  // Check if transactions are concentrated in few countries
  const sortedCountries = Object.entries(countryCounts)
    .sort((a, b) => b[1] - a[1]);

  const topCountryRatio = sortedCountries[0][1] / locations.length;
  const topTwoCountriesRatio = (sortedCountries[0][1] + sortedCountries[1][1]) / locations.length;

  return {
    clustered: topTwoCountriesRatio > 0.8,
    clusters: sortedCountries.slice(0, 3).map(([country, count]) => ({
      country,
      count,
      ratio: count / locations.length
    }))
  };
}

/**
 * Calculate volume risk
 */
function calculateVolumeRisk(transactions) {
  const amounts = transactions.map(t => t.get('amount'));
  const totalVolume = amounts.reduce((a, b) => a + b, 0);
  const avgVolume = totalVolume / amounts.length;

  // Calculate risk based on volume thresholds
  const thresholds = {
    low: 10000,
    medium: 50000,
    high: 100000
  };

  let riskScore = 0;
  if (avgVolume > thresholds.high) {
    riskScore = 70;
  } else if (avgVolume > thresholds.medium) {
    riskScore = 50;
  } else if (avgVolume > thresholds.low) {
    riskScore = 30;
  }

  return {
    score: riskScore,
    totalVolume,
    avgVolume,
    maxVolume: Math.max(...amounts),
    minVolume: Math.min(...amounts)
  };
}

/**
 * Calculate frequency risk
 */
function calculateFrequencyRisk(transactions) {
  const timestamps = transactions.map(t => new Date(t.get('createdAt')).getTime());
  const timeSpan = Math.max(...timestamps) - Math.min(...timestamps);
  const frequency = transactions.length / (timeSpan / (1000 * 60 * 60 * 24)); // transactions per day

  // Calculate risk based on frequency thresholds
  const thresholds = {
    low: 1,
    medium: 5,
    high: 10
  };

  let riskScore = 0;
  if (frequency > thresholds.high) {
    riskScore = 70;
  } else if (frequency > thresholds.medium) {
    riskScore = 50;
  } else if (frequency > thresholds.low) {
    riskScore = 30;
  }

  return {
    score: riskScore,
    frequency,
    timeSpanDays: Math.round(timeSpan / (1000 * 60 * 60 * 24)),
    transactionCount: transactions.length
  };
}

/**
 * Calculate variability risk
 */
function calculateVariabilityRisk(transactions) {
  const amounts = transactions.map(t => t.get('amount'));
  const avgAmount = amounts.reduce((a, b) => a + b, 0) / amounts.length;
  const variance = amounts.reduce((sum, amount) => sum + Math.pow(amount - avgAmount, 2), 0) / amounts.length;
  const stdDev = Math.sqrt(variance);
  const coefficientOfVariation = stdDev / avgAmount;

  // Calculate risk based on variability
  let riskScore = 0;
  if (coefficientOfVariation > 1.5) {
    riskScore = 70;
  } else if (coefficientOfVariation > 1.0) {
    riskScore = 50;
  } else if (coefficientOfVariation > 0.5) {
    riskScore = 30;
  }

  return {
    score: riskScore,
    avgAmount,
    stdDev,
    coefficientOfVariation
  };
}

/**
 * Calculate geographic risk
 */
function calculateGeographicRisk(transactions) {
  const locations = transactions
    .map(t => t.get('metadata')?.location)
    .filter(l => l && l.countryCode);

  if (locations.length === 0) {
    return {
      score: 10,
      message: 'No location data available'
    };
  }

  // Check against high-risk jurisdictions
  const highRiskCountries = ['XX', 'YY', 'ZZ']; // Replace with actual codes
  const highRiskTransactions = locations.filter(l => highRiskCountries.includes(l.countryCode));

  const highRiskRatio = highRiskTransactions.length / locations.length;

  // Calculate risk based on high-risk country exposure
  let riskScore = 0;
  if (highRiskRatio > 0.3) {
    riskScore = 80;
  } else if (highRiskRatio > 0.1) {
    riskScore = 50;
  } else if (highRiskRatio > 0) {
    riskScore = 20;
  }

  return {
    score: riskScore,
    highRiskRatio,
    highRiskTransactions: highRiskTransactions.length,
    totalTransactions: locations.length
  };
}

/**
 * Calculate temporal risk
 */
function calculateTemporalRisk(transactions) {
  const timestamps = transactions.map(t => new Date(t.get('createdAt')));
  const hours = timestamps.map(t => t.getHours());

  // Check for unusual time patterns
  const unusualHours = hours.filter(h => h < 6 || h > 22);
  const unusualRatio = unusualHours.length / hours.length;

  // Check for weekend transactions
  const weekendTransactions = timestamps.filter(t => t.getDay() === 0 || t.getDay() === 6);
  const weekendRatio = weekendTransactions.length / timestamps.length;

  // Calculate risk based on temporal patterns
  let riskScore = 0;
  if (unusualRatio > 0.5 || weekendRatio > 0.5) {
    riskScore = 60;
  } else if (unusualRatio > 0.3 || weekendRatio > 0.3) {
    riskScore = 40;
  } else if (unusualRatio > 0.1 || weekendRatio > 0.1) {
    riskScore = 20;
  }

  return {
    score: riskScore,
    unusualRatio,
    weekendRatio,
    unusualHoursCount: unusualHours.length,
    weekendTransactionsCount: weekendTransactions.length
  };
}

/**
 * Calculate network risk
 */
async function calculateNetworkRisk(userId) {
  // Get transactions with different counterparties
  const Transaction = Parse.Object.extend('Transaction');
  const query = new Parse.Query(Transaction);
  query.equalTo('userId', userId);
  query.limit(100);

  const transactions = await query.find({ useMasterKey: true });

  // Count unique counterparties
  const counterparties = new Set();
  transactions.forEach(t => {
    if (t.get('merchantId')) {
      counterparties.add(t.get('merchantId'));
    }
  });

  // Calculate risk based on network diversity
  const uniqueCounterparties = counterparties.size;
  const transactionCount = transactions.length;
  const ratio = uniqueCounterparties / transactionCount;

  let riskScore = 0;
  if (ratio < 0.2 && transactionCount > 10) {
    riskScore = 60;
  } else if (ratio < 0.3 && transactionCount > 10) {
    riskScore = 40;
  } else if (ratio < 0.4 && transactionCount > 10) {
    riskScore = 20;
  }

  return {
    score: riskScore,
    uniqueCounterparties,
    transactionCount,
    ratio
  };
}

/**
 * Calculate historical risk
 */
async function calculateHistoricalRisk(userId) {
  // Get user's historical alerts
  const Alert = Parse.Object.extend('Alert');
  const query = new Parse.Query(Alert);
  query.equalTo('userId', userId);
  query.limit(100);

  const alerts = await query.find({ useMasterKey: true });

  // Count alerts by severity
  const criticalAlerts = alerts.filter(a => a.get('severity') === 'critical').length;
  const highAlerts = alerts.filter(a => a.get('severity') === 'high').length;
  const mediumAlerts = alerts.filter(a => a.get('severity') === 'medium').length;

  // Calculate risk based on historical alerts
  let riskScore = 0;
  if (criticalAlerts > 0) {
    riskScore += 40;
  }
  if (highAlerts > 2) {
    riskScore += 30;
  } else if (highAlerts > 0) {
    riskScore += 15;
  }
  if (mediumAlerts > 5) {
    riskScore += 20;
  } else if (mediumAlerts > 2) {
    riskScore += 10;
  }

  return {
    score: Math.min(100, riskScore),
    criticalAlerts,
    highAlerts,
    mediumAlerts,
    totalAlerts: alerts.length
  };
}

/**
 * Calculate predictive risk score
 */
function calculatePredictiveRiskScore(riskFactors) {
  const weights = {
    transactionVolume: 0.15,
    transactionFrequency: 0.15,
    amountVariability: 0.15,
    geographicDistribution: 0.15,
    temporalPatterns: 0.10,
    networkConnections: 0.15,
    historicalFraud: 0.15
  };

  let totalScore = 0;

  for (const [factor, data] of Object.entries(riskFactors)) {
    if (weights[factor] && data.score !== undefined) {
      totalScore += data.score * weights[factor];
    }
  }

  return Math.min(100, totalScore);
}

/**
 * Calculate confidence level
 */
function calculateConfidence(transactionCount) {
  if (transactionCount < 10) {
    return 'low';
  } else if (transactionCount < 50) {
    return 'medium';
  } else {
    return 'high';
  }
}

/**
 * Generate risk recommendations
 */
function generateRiskRecommendations(riskLevel, riskFactors) {
  const recommendations = [];

  if (riskLevel === 'critical' || riskLevel === 'high') {
    recommendations.push({
      type: 'immediate_action',
      message: 'Immediate review required for this user',
      priority: 'high'
    });
  }

  if (riskFactors.transactionVolume.score > 50) {
    recommendations.push({
      type: 'monitoring',
      message: 'Consider implementing volume-based monitoring',
      priority: 'medium'
    });
  }

  if (riskFactors.transactionFrequency.score > 50) {
    recommendations.push({
      type: 'monitoring',
      message: 'Consider implementing frequency-based monitoring',
      priority: 'medium'
    });
  }

  if (riskFactors.geographicDistribution.score > 50) {
    recommendations.push({
      type: 'verification',
      message: 'Consider enhanced due diligence for geographic risk',
      priority: 'high'
    });
  }

  if (riskFactors.historicalFraud.score > 50) {
    recommendations.push({
      type: 'review',
      message: 'Review historical alerts and patterns',
      priority: 'high'
    });
  }

  return recommendations;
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
