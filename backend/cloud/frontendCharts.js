const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Frontend Charts Management

/**
 * Get chart configuration
 */
Parse.Cloud.define('getChartConfiguration', async (request) => {
  const user = request.user;
  const { chartType, dataSource, timeRange, filters } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const chartConfig = {
      timestamp: new Date(),
      chartType,
      dataSource,
      timeRange,
      filters,
      configuration: await getChartConfigByType(chartType),
      data: await getChartData(chartType, dataSource, timeRange, filters)
    };

    return chartConfig;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get chart configuration by type
 */
async function getChartConfigByType(chartType) {
  try {
    switch (chartType) {
      case 'transaction_volume':
        return {
          chartType: 'line',
          title: 'Volume des transactions',
          description: 'Volume des transactions sur une période donnée',
          xAxis: 'Date',
          yAxis: 'Montant',
          series: [
            {
              name: 'Transactions',
              color: '#007bff',
              dataKey: 'count'
            },
            {
              name: 'Montant',
              color: '#28a745',
              dataKey: 'amount'
            }
          ],
          aggregation: 'sum',
          showLegend: true,
          showTooltip: true,
          showDataLabels: true
        };
      case 'transaction_risk_distribution':
        return {
          chartType: 'pie',
          title: 'Distribution des risques de transactions',
          description: 'Répartition des transactions par niveau de risque',
          series: [
            {
              name: 'Critique (≥75)',
              color: '#dc3545',
              dataKey: 'critical'
            },
            {
              name: 'Élevé (50-74)',
              color: '#ffc107',
              dataKey: 'high'
            },
            {
              name: 'Moyen (25-49)',
              color: '#fd7e14',
              dataKey: 'medium'
            },
            {
              name: 'Faible (<25)',
              color: '#28a745',
              dataKey: 'low'
            }
          ],
          showLegend: true,
          showTooltip: true,
          showDataLabels: true
        };
      case 'alert_trends':
        return {
          chartType: 'bar',
          title: 'Tendances des alertes',
          description: 'Nombre d\'alertes par jour/semaine/mois',
          xAxis: 'Date',
          yAxis: 'Nombre d\'alertes',
          series: [
            {
              name: 'Alertes',
              color: '#dc3545',
              dataKey: 'critical'
            },
            {
              name: 'Alertes',
              color: '#ffc107',
              dataKey: 'high'
            },
            {
              name: 'Alertes',
              color: '#fd7e14',
              dataKey: 'medium'
            },
            {
              name: 'Alertes',
              color: '#28a745',
              dataKey: 'low'
            }
          ],
          aggregation: 'count',
          showLegend: true,
          showTooltip: true,
          showDataLabels: true
        };
      case 'case_resolution_time':
        return {
          chartType: 'bar',
          title: 'Temps de résolution des cas',
          description: 'Temps moyen de résolution des cas par priorité',
          xAxis: 'Priorité',
          yAxis: 'Temps (jours)',
          series: [
            {
              name: 'Critique',
              color: '#dc3545',
              dataKey: 'critical'
            },
            {
              name: 'Élevée',
              color: '#ffc107',
              dataKey: 'high'
            },
            {
              name: 'Moyenne',
              color: '#fd7e14',
              dataKey: 'medium'
            },
            {
              name: 'Faible',
              color: '#28a745',
              dataKey: 'low'
            }
          ],
          aggregation: 'avg',
          showLegend: true,
          showTooltip: true,
          showDataLabels: true
        };
      case 'compliance_score':
        return {
          chartType: 'gauge',
          title: 'Score de conformité',
          description: 'Score global de conformité AML/KYC',
          min: 0,
          max: 100,
          thresholds: [
            { value: 25, color: '#28a745', label: 'Faible' },
            { value: 50, color: '#fd7e14', label: 'Moyen' },
            { value: 75, color: '#ffc107', label: 'Élevé' },
            { value: 90, color: '#dc3545', label: 'Critique' }
          ],
          showLegend: true,
          showTooltip: true
        };
      case 'sanctions_matches':
        return {
          chartType: 'bar',
          title: 'Correspondances sanctions',
          description: 'Nombre de correspondances sanctions par base de données',
          xAxis: 'Base de données',
          yAxis: 'Correspondances',
          series: [
            {
              name: 'OFAC',
              color: '#007bff',
              dataKey: 'ofac'
            },
            {
              name: 'UE',
              color: '#28a745',
              dataKey: 'eu'
            },
            {
              name: 'ONU',
              color: '#fd7e14',
              dataKey: 'onu'
            },
            {
              name: 'UK',
              color: '#ffc107',
              dataKey: 'uk'
            },
            {
              name: 'FATF',
              color: '#dc3545',
              dataKey: 'fatf'
            }
          ],
          aggregation: 'count',
          showLegend: true,
          showTooltip: true,
          showDataLabels: true
        };
      case 'pep_matches':
        return {
          chartType: 'bar',
          title: 'Correspondances PEP',
          description: 'Nombre de correspondances PEP par base de données',
          xAxis: 'Base de données',
          yAxis: 'Correspondances',
          series: [
            {
              name: 'WorldCheck',
              color: '#007bff',
              dataKey: 'worldcheck'
            },
            {
              name: 'DowJones',
              color: '#28a745',
              dataKey: 'dowjones'
            },
            {
              name: 'LexisNexis',
              color: '#fd7e14',
              dataKey: 'lexisnexis'
            },
            {
              name: 'Bloomberg',
              color: '#ffc107',
              dataKey: 'bloomberg'
            }
          ],
          aggregation: 'count',
          showLegend: true,
          showTooltip: true,
          showDataLabels: true
        };
      case 'kyc_verification_rates':
        return {
          chartType: 'pie',
          title: 'Taux de vérification KYC',
          description: 'Taux de réussite des vérifications KYC par type de document',
          series: [
            {
              name: 'Carte d\'identité',
              color: '#007bff',
              dataKey: 'id_card'
            },
            {
              name: 'Passeport',
              color: '#28a745',
              dataKey: 'passport'
            },
            {
              name: 'Permis de conduire',
              color: '#fd7e14',
              dataKey: 'driving_license'
            },
            {
              name: 'Justificatif de domicile',
              color: '#ffc107',
              dataKey: 'proof_of_address'
            },
            {
              name: 'Autre',
              color: '#dc3545',
              dataKey: 'other'
            }
          ],
          showLegend: true,
          showTooltip: true,
          showDataLabels: true
        };
      default:
        return {
          chartType: 'line',
          title: 'Volume des transactions',
          description: 'Volume des transactions sur une période donnée',
          xAxis: 'Date',
          yAxis: 'Montant',
          series: [
            {
              name: 'Transactions',
              color: '#007bff',
              dataKey: 'count'
            },
            {
              name: 'Montant',
              color: '#28a745',
              dataKey: 'amount'
            }
          ],
          aggregation: 'sum',
          showLegend: true,
          showTooltip: true,
          showDataLabels: true
        };
    }
  } catch (error) {
    return {
      error: `Failed to get chart configuration: ${error.message}`
    };
  }
}

/**
 * Get chart data
 */
async function getChartData(chartType, dataSource, timeRange, filters) {
  try {
    const startDate = new Date();
    const endDate = new Date();

    switch (timeRange) {
      case '24h':
        startDate.setDate(startDate.getDate() - 1);
        break;
      case '7d':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case '30d':
        startDate.setDate(startDate.getDate() - 30);
        break;
      case '90d':
        startDate.setDate(startDate.getDate() - 90);
        break;
      case '1y':
        startDate.setFullYear(startDate.getFullYear() - 1);
        break;
      default:
        startDate.setDate(startDate.getDate() - 30);
        break;
    }

    switch (chartType) {
      case 'transaction_volume':
        return await getTransactionVolumeData(startDate, endDate, filters);
      case 'transaction_risk_distribution':
        return await getTransactionRiskDistributionData(startDate, endDate, filters);
      case 'alert_trends':
        return await getAlertTrendsData(startDate, endDate, filters);
      case 'case_resolution_time':
        return await getCaseResolutionTimeData(startDate, endDate, filters);
      case 'compliance_score':
        return await getComplianceScoreData();
      case 'sanctions_matches':
        return await getSanctionsMatchesData();
      case 'pep_matches':
        return await getPEPMatchesData();
      case 'kyc_verification_rates':
        return await getKYCVerificationRatesData(startDate, endDate, filters);
      default:
        return await getTransactionVolumeData(startDate, endDate, filters);
    }
  } catch (error) {
    return {
      error: `Failed to get chart data: ${error.message}`
    };
  }
}

/**
 * Get transaction volume data
 */
async function getTransactionVolumeData(startDate, endDate, filters) {
  try {
    const Transaction = Parse.Object.extend('Transaction');
    const query = new Parse.Query(Transaction);

    query.greaterThanOrEqualTo('createdAt', startDate);
    query.lessThanOrEqualTo('createdAt', endDate);

    if (filters && filters.status) {
      query.equalTo('status', filters.status);
    }

    if (filters && filters.currency) {
      query.equalTo('currency', filters.currency);
    }

    query.ascending('createdAt');
    query.limit(1000);

    const transactions = await query.find({ useMasterKey: true });

    // Group by date
    const groupedData = {};
    for (const transaction of transactions) {
      const date = new Date(transaction.get('createdAt')).toLocaleDateString();
      if (!groupedData[date]) {
        groupedData[date] = {
          count: 0,
          amount: 0
        };
      }
      groupedData[date].count++;
      groupedData[date].amount += transaction.get('amount');
    }

    // Format data for chart
    const labels = Object.keys(groupedData).sort();
    const countData = labels.map(date => groupedData[date].count);
    const amountData = labels.map(date => groupedData[date].amount);

    return {
      labels,
      datasets: [
        {
          label: 'Nombre de transactions',
          data: countData,
          backgroundColor: 'rgba(0, 123, 255, 0.5)'
        },
        {
          label: 'Montant total',
          data: amountData,
          backgroundColor: 'rgba(0, 123, 255, 0.5)'
        }
      ]
    };
  } catch (error) {
    return {
      error: `Failed to get transaction volume data: ${error.message}`
    };
  }
}

/**
 * Get transaction risk distribution data
 */
async function getTransactionRiskDistributionData(startDate, endDate, filters) {
  try {
    const Transaction = Parse.Object.extend('Transaction');
    const query = new Parse.Query(Transaction);

    query.greaterThanOrEqualTo('createdAt', startDate);
    query.lessThanOrEqualTo('createdAt', endDate);

    if (filters && filters.status) {
      query.equalTo('status', filters.status);
    }

    query.limit(1000);

    const transactions = await query.find({ useMasterKey: true });

    // Group by risk level
    const riskLevels = {
      critical: transactions.filter(t => (t.get('amlRiskScore') || 0) >= 75).length,
      high: transactions.filter(t => {
        const score = t.get('amlRiskScore') || 0;
        return score >= 50 && score < 75;
      }).length,
      medium: transactions.filter(t => {
        const score = t.get('amlRiskScore') || 0;
        return score >= 25 && score < 50;
      }).length,
      low: transactions.filter(t => {
        const score = t.get('amlRiskScore') || 0;
        return score < 25;
      }).length
    };

    return {
      labels: ['Critique (≥75)', 'Élevé (50-74)', 'Moyen (25-49)', 'Faible (<25)'],
      datasets: [
        {
          label: 'Nombre de transactions',
          data: [
            riskLevels.critical,
            riskLevels.high,
            riskLevels.medium,
            riskLevels.low
          ],
          backgroundColor: [
            'rgba(220, 53, 69, 0.6)',
            'rgba(248, 113, 113, 0.6)',
            'rgba(253, 126, 20, 0.6)',
            'rgba(253, 126, 20, 0.6)'
          ]
        }
      ]
    };
  } catch (error) {
    return {
      error: `Failed to get transaction risk distribution data: ${error.message}`
    };
  }
}

/**
 * Get alert trends data
 */
async function getAlertTrendsData(startDate, endDate, filters) {
  try {
    const Alert = Parse.Object.extend('Alert');
    const query = new Parse.Query(Alert);

    query.greaterThanOrEqualTo('createdAt', startDate);
    query.lessThanOrEqualTo('createdAt', endDate);

    if (filters && filters.severity) {
      query.equalTo('severity', filters.severity);
    }

    query.limit(1000);

    const alerts = await query.find({ useMasterKey: true });

    // Group by date
    const groupedData = {};
    for (const alert of alerts) {
      const date = new Date(alert.get('createdAt')).toLocaleDateString();
      if (!groupedData[date]) {
        groupedData[date] = {
          critical: 0,
          high: 0,
          medium: 0,
          low: 0
        };
      }

      const severity = alert.get('severity');
      groupedData[date][severity]++;
    }

    // Format data for chart
    const labels = Object.keys(groupedData).sort();
    const criticalData = labels.map(date => groupedData[date].critical);
    const highData = labels.map(date => groupedData[date].high);
    const mediumData = labels.map(date => groupedData[date].medium);
    const lowData = labels.map(date => groupedData[date].low);

    return {
      labels,
      datasets: [
        {
          label: 'Alertes critiques',
          data: criticalData,
          backgroundColor: 'rgba(220, 53, 69, 0.6)'
        },
        {
          label: 'Alertes élevées',
          data: highData,
          backgroundColor: 'rgba(248, 113, 113, 0.6)'
        },
        {
          label: 'Alertes moyennes',
          data: mediumData,
          backgroundColor: 'rgba(253, 126, 20, 0.6)'
        },
        {
          label: 'Alertes faibles',
          data: lowData,
          backgroundColor: 'rgba(253, 126, 20, 0.6)'
        }
      ]
    };
  } catch (error) {
    return {
      error: `Failed to get alert trends data: ${error.message}`
    };
  }
}

/**
 * Get case resolution time data
 */
async function getCaseResolutionTimeData(startDate, endDate, filters) {
  try {
    const Case = Parse.Object.extend('Case');
    const query = new Parse.Query(Case);

    query.equalTo('status', 'closed');
    query.greaterThanOrEqualTo('closedAt', startDate);
    query.lessThanOrEqualTo('closedAt', endDate);

    if (filters && filters.caseType) {
      query.equalTo('caseType', filters.caseType);
    }

    query.limit(1000);

    const cases = await query.find({ useMasterKey: true });

    // Calculate resolution time in days
    const resolutionTimes = cases.map(c => {
      const createdAt = new Date(c.get('createdAt')).getTime();
      const closedAt = new Date(c.get('closedAt')).getTime();
      const resolutionTimeMs = closedAt - createdAt;
      const resolutionTimeDays = Math.round(resolutionTimeMs / (1000 * 60 * 60 * 24));
      return resolutionTimeDays;
    });

    // Group by priority
    const priorityData = {
      critical: [],
      high: [],
      medium: [],
      low: []
    };

    for (let i = 0; i < cases.length; i++) {
      const caseRecord = cases[i];
      const priority = caseRecord.get('priority');
      const resolutionTime = resolutionTimes[i];

      priorityData[priority].push(resolutionTime);
    }

    // Calculate average resolution time by priority
    const avgCritical = priorityData.critical.length > 0 ? 
      priorityData.critical.reduce((sum, time) => sum + time, 0) / priorityData.critical.length : 0;
    const avgHigh = priorityData.high.length > 0 ? 
      priorityData.high.reduce((sum, time) => sum + time, 0) / priorityData.high.length : 0;
    const avgMedium = priorityData.medium.length > 0 ? 
      priorityData.medium.reduce((sum, time) => sum + time, 0) / priorityData.medium.length : 0;
    const avgLow = priorityData.low.length > 0 ? 
      priorityData.low.reduce((sum, time) => sum + time, 0) / priorityData.low.length : 0;

    return {
      labels: ['Critique', 'Élevée', 'Moyenne', 'Faible'],
      datasets: [
        {
          label: 'Temps moyen de résolution (jours)',
          data: [avgCritical, avgHigh, avgMedium, avgLow],
          backgroundColor: [
            'rgba(220, 53, 69, 0.6)',
            'rgba(248, 113, 113, 0.6)',
            'rgba(253, 126, 20, 0.6)',
            'rgba(253, 126, 20, 0.6)'
          ]
        }
      ]
    };
  } catch (error) {
    return {
      error: `Failed to get case resolution time data: ${error.message}`
    };
  }
}

/**
 * Get compliance score data
 */
async function getComplianceScoreData() {
  try {
    const Transaction = Parse.Object.extend('Transaction');
    const Alert = Parse.Object.extend('Alert');
    const KYCVerification = Parse.Object.extend('KYCVerification');

    const [transactionCount, alertCount, verificationCount] = await Promise.all([
      new Parse.Query(Transaction).count({ useMasterKey: true }),
      new Parse.Query(Alert).equalTo('isResolved', false).count({ useMasterKey: true }),
      new Parse.Query(KYCVerification).count({ useMasterKey: true })
    ]);

    // Calculate risk score
    const highRiskTransactions = await new Parse.Query(Transaction)
      .greaterThanOrEqualTo('amlRiskScore', 75)
      .count({ useMasterKey: true });

    const riskScore = Math.max(0, 100 - (highRiskTransactions / transactionCount) * 50);

    // Calculate compliance score
    const alertScore = Math.max(0, 100 - (alertCount / Math.max(1, transactionCount)) * 30);
    const verificationScore = Math.max(0, 100 - (verificationCount / Math.max(1, transactionCount)) * 20);

    const complianceScore = (100 - riskScore) * 0.4 + alertScore * 0.3 + verificationScore * 0.3;

    return {
      score: Math.round(complianceScore),
      level: complianceScore >= 75 ? 'Critique' : 
              complianceScore >= 50 ? 'Élevée' : 
              complianceScore >= 25 ? 'Moyenne' : 'Faible',
      components: {
        risk: 100 - riskScore,
        alerts: 100 - alertScore,
        verifications: 100 - verificationScore
      },
      thresholds: [
        { value: 25, color: '#28a745', label: 'Faible' },
        { value: 50, color: '#fd7e14', label: 'Moyen' },
        { value: 75, color: '#ffc107', label: 'Élevée' },
        { value: 90, color: '#dc3545', label: 'Critique' }
      ]
    };
  } catch (error) {
    return {
      error: `Failed to get compliance score data: ${error.message}`
    };
  }
}

/**
 * Get sanctions matches data
 */
async function getSanctionsMatchesData() {
  try {
    const SanctionsCheck = Parse.Object.extend('SanctionsCheck');
    const query = new Parse.Query(SanctionsCheck);

    query.equalTo('isMatch', true);
    query.limit(100);

    const checks = await query.find({ useMasterKey: true });

    // Group by database
    const databaseCounts = {
      OFAC: checks.filter(c => c.get('databaseName') === 'OFAC').length,
      EU: checks.filter(c => c.get('databaseName') === 'EU').length,
      UN: checks.filter(c => c.get('databaseName') === 'UN').length,
      UK: checks.filter(c => c.get('databaseName') === 'UK').length,
      FATF: checks.filter(c => c.get('databaseName') === 'FATF').length
    };

    return {
      labels: ['OFAC', 'EU', 'ONU', 'UK', 'FATF'],
      datasets: [
        {
          label: 'Correspondances',
          data: [
            databaseCounts.OFAC,
            databaseCounts.EU,
            databaseCounts.UN,
            databaseCounts.UK,
            databaseCounts.FATF
          ],
          backgroundColor: [
            'rgba(0, 123, 255, 0.5)',
            'rgba(255, 193, 7, 0.5)',
            'rgba(54, 162, 235, 0.5)',
            'rgba(255, 235, 59, 0.5)',
            'rgba(255, 193, 7, 0.5)'
          ]
        }
      ]
    };
  } catch (error) {
    return {
      error: `Failed to get sanctions matches data: ${error.message}`
    };
  }
}

/**
 * Get PEP matches data
 */
async function getPEPMatchesData() {
  try {
    const PEPCheck = Parse.Object.extend('PEPCheck');
    const query = new Parse.Query(PEPCheck);

    query.equalTo('isMatch', true);
    query.limit(100);

    const checks = await query.find({ useMasterKey: true });

    // Group by database
    const databaseCounts = {
      WorldCheck: checks.filter(c => c.get('databaseName') === 'WorldCheck').length,
      DowJones: checks.filter(c => c.get('databaseName') === 'DowJones').length,
      LexisNexis: checks.filter(c => c.get('databaseName') === 'LexisNexis').length,
      Bloomberg: checks.filter(c => c.get('databaseName') === 'Bloomberg').length
    };

    return {
      labels: ['WorldCheck', 'DowJones', 'LexisNexis', 'Bloomberg'],
      datasets: [
        {
          label: 'Correspondances',
          data: [
            databaseCounts.WorldCheck,
            databaseCounts.DowJones,
            databaseCounts.LexisNexis,
            databaseCounts.Bloomberg
          ],
          backgroundColor: [
            'rgba(0, 123, 255, 0.5)',
            'rgba(255, 193, 7, 0.5)',
            'rgba(54, 162, 235, 0.5)',
            'rgba(255, 235, 59, 0.5)'
          ]
        }
      ]
    };
  } catch (error) {
    return {
      error: `Failed to get PEP matches data: ${error.message}`
    };
  }
}

/**
 * Get KYC verification rates data
 */
async function getKYCVerificationRatesData(startDate, endDate, filters) {
  try {
    const KYCVerification = Parse.Object.extend('KYCVerification');
    const query = new Parse.Query(KYCVerification);

    query.greaterThanOrEqualTo('createdAt', startDate);
    query.lessThanOrEqualTo('createdAt', endDate);

    if (filters && filters.documentType) {
      query.equalTo('documentType', filters.documentType);
    }

    query.limit(1000);

    const verifications = await query.find({ useMasterKey: true });

    // Group by document type
    const documentCounts = {};
    const documentSuccessCounts = {};

    for (const verification of verifications) {
      const docType = verification.get('documentType');
      const status = verification.get('status');

      if (!documentCounts[docType]) {
        documentCounts[docType] = {
          total: 0,
          approved: 0,
          rejected: 0,
          pending: 0
        };
      }

      documentCounts[docType].total++;

      if (status === 'approved') {
        documentSuccessCounts[docType] = (documentSuccessCounts[docType] || 0) + 1;
      } else if (status === 'rejected') {
        documentCounts[docType].rejected++;
      } else if (status === 'pending') {
        documentCounts[docType].pending++;
      }
    }

    // Calculate success rates
    const documentTypes = Object.keys(documentCounts);
    const successRates = documentTypes.map(docType => {
      const counts = documentCounts[docType];
      const successCount = documentSuccessCounts[docType] || 0;
      return (successCount / counts.total) * 100;
    });

    return {
      labels: documentTypes,
      datasets: [
        {
          label: 'Taux de réussite',
          data: successRates,
          backgroundColor: [
            'rgba(0, 123, 255, 0.5)',
            'rgba(255, 193, 7, 0.5)',
            'rgba(54, 162, 235, 0.5)',
            'rgba(255, 235, 59, 0.5)',
            'rgba(255, 193, 7, 0.5)'
          ]
        }
      ]
    };
  } catch (error) {
    return {
      error: `Failed to get KYC verification rates data: ${error.message}`
    };
  }
}
