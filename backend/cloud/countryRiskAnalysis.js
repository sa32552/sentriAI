const Parse = require('parse/node');
const axios = require('axios');
const config = require('../config/parse_config');

// Cloud Functions for Country Risk Analysis Services

/**
 * Configure country risk analysis service
 */
Parse.Cloud.define('configureCountryRiskService', async (request) => {
  const user = request.user;
  const { serviceName, apiKey, apiEndpoint, updateFrequency } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to configure country risk services');
  }

  if (!serviceName || !apiKey) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Service name and API key are required');
  }

  try {
    // Validate service name
    const validServices = ['WorldBank', 'IMF', 'TransparencyInternational', 'FATF', 'EconomistIntelligenceUnit'];
    if (!validServices.includes(serviceName)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid service name');
    }

    // Create country risk service record
    const CountryRiskService = Parse.Object.extend('CountryRiskService');
    const service = new CountryRiskService();

    service.set('serviceName', serviceName);
    service.set('apiKey', apiKey);
    if (apiEndpoint) {
      service.set('apiEndpoint', apiEndpoint);
    }
    service.set('updateFrequency', updateFrequency || 'monthly');
    service.set('isActive', true);
    service.set('lastUpdated', null);
    service.set('createdBy', user.id);
    service.set('createdAt', new Date());

    await service.save(null, { useMasterKey: true });

    // Test connection
    const testResult = await testCountryRiskService(service);

    if (!testResult.success) {
      throw new Parse.Error(Parse.Error.CONNECTION_FAILED, 'Failed to connect to country risk service');
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'COUNTRY_RISK_SERVICE_CONFIGURED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      serviceId: service.id,
      serviceName,
      updateFrequency
    });
    await auditLog.save(null, { useMasterKey: true });

    return service.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Test country risk service connection
 */
async function testCountryRiskService(service) {
  const serviceName = service.get('serviceName');
  const apiKey = service.get('apiKey');
  const apiEndpoint = service.get('apiEndpoint');

  try {
    // In a real implementation, this would call the actual service API
    // For now, we'll simulate the connection test
    console.log(`Testing connection to ${serviceName} country risk service`);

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
 * Get country risk assessment
 */
Parse.Cloud.define('getCountryRisk', async (request) => {
  const user = request.user;
  const { countryCode, riskType } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!countryCode) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Country code is required');
  }

  try {
    // Get country risk assessment from all configured services
    const CountryRiskService = Parse.Object.extend('CountryRiskService');
    const query = new Parse.Query(CountryRiskService);
    query.equalTo('isActive', true);
    const services = await query.find({ useMasterKey: true });

    if (services.length === 0) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'No country risk services configured');
    }

    // Get risk assessments from all services
    const riskAssessments = [];
    for (const service of services) {
      const assessment = await getCountryRiskFromService(service, countryCode, riskType);
      riskAssessments.push(assessment);
    }

    // Calculate overall risk score
    const overallRisk = calculateOverallCountryRisk(riskAssessments);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'COUNTRY_RISK_ASSESSED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      countryCode,
      riskType,
      overallRisk,
      servicesCount: riskAssessments.length
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      countryCode,
      overallRisk,
      riskAssessments,
      assessedAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get country risk from service
 */
async function getCountryRiskFromService(service, countryCode, riskType) {
  const serviceName = service.get('serviceName');
  const apiKey = service.get('apiKey');
  const apiEndpoint = service.get('apiEndpoint');

  try {
    // In a real implementation, this would call the actual service API
    // For now, we'll simulate the risk assessment

    // Simulate risk assessment based on country code
    const mockRiskAssessment = {
      serviceName,
      countryCode,
      riskType: riskType || 'overall',
      riskScore: Math.floor(Math.random() * 100),
      riskLevel: 'medium',
      details: {}
    };

    // Add service-specific details
    switch (serviceName) {
      case 'WorldBank':
        mockRiskAssessment.details = {
          governanceIndicators: {
            voiceAndAccountability: 75,
            politicalStability: 70,
            governmentEffectiveness: 80,
            regulatoryQuality: 75,
            ruleOfLaw: 70,
            controlOfCorruption: 65
          },
          incomeLevel: 'Upper middle income',
          region: 'Europe & Central Asia'
        };
        break;
      case 'TransparencyInternational':
        mockRiskAssessment.details = {
          corruptionPerceptionsIndex: 65,
          rank: 45,
          score: 65,
          trend: 'improving'
        };
        break;
      case 'FATF':
        mockRiskAssessment.details = {
          mutualEvaluation: 'compliant',
          followUp: 'none',
          greyList: false,
          highRiskJurisdiction: false
        };
        break;
    }

    return mockRiskAssessment;
  } catch (error) {
    throw new Error(`Country risk assessment failed: ${error.message}`);
  }
}

/**
 * Calculate overall country risk
 */
function calculateOverallCountryRisk(riskAssessments) {
  if (riskAssessments.length === 0) {
    return {
      riskScore: 50,
      riskLevel: 'medium',
      confidence: 'low'
    };
  }

  // Calculate weighted average of risk scores
  const weights = {
    'WorldBank': 0.25,
    'IMF': 0.2,
    'TransparencyInternational': 0.2,
    'FATF': 0.2,
    'EconomistIntelligenceUnit': 0.15
  };

  let totalWeight = 0;
  let weightedSum = 0;

  for (const assessment of riskAssessments) {
    const weight = weights[assessment.serviceName] || 0.2;
    weightedSum += assessment.riskScore * weight;
    totalWeight += weight;
  }

  const overallRiskScore = weightedSum / totalWeight;

  // Determine risk level
  let riskLevel = 'low';
  if (overallRiskScore >= 80) {
    riskLevel = 'critical';
  } else if (overallRiskScore >= 60) {
    riskLevel = 'high';
  } else if (overallRiskScore >= 40) {
    riskLevel = 'medium';
  }

  // Calculate confidence based on number of assessments
  let confidence = 'low';
  if (riskAssessments.length >= 4) {
    confidence = 'high';
  } else if (riskAssessments.length >= 2) {
    confidence = 'medium';
  }

  return {
    riskScore: Math.round(overallRiskScore),
    riskLevel,
    confidence,
    sources: riskAssessments.map(a => a.serviceName)
  };
}

/**
 * Update country risk data
 */
Parse.Cloud.define('updateCountryRiskData', async (request) => {
  const user = request.user;
  const { serviceId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update country risk data');
  }

  if (!serviceId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Service ID is required');
  }

  try {
    // Get country risk service
    const CountryRiskService = Parse.Object.extend('CountryRiskService');
    const query = new Parse.Query(CountryRiskService);
    const service = await query.get(serviceId, { useMasterKey: true });

    if (!service) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Country risk service not found');
    }

    // Update country risk data
    const updateResult = await updateCountryRiskFromService(service);

    // Update last updated timestamp
    service.set('lastUpdated', new Date());
    await service.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'COUNTRY_RISK_DATA_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      serviceId,
      serviceName: service.get('serviceName'),
      countriesUpdated: updateResult.countriesUpdated,
      updateDuration: updateResult.duration
    });
    await auditLog.save(null, { useMasterKey: true });

    return updateResult;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update country risk from service
 */
async function updateCountryRiskFromService(service) {
  const startTime = Date.now();

  try {
    // In a real implementation, this would fetch and update country risk data
    // from the actual service API

    // Simulate update
    const countriesUpdated = Math.floor(Math.random() * 200) + 100;
    const duration = Date.now() - startTime;

    return {
      success: true,
      countriesUpdated,
      duration
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Get country risk statistics
 */
Parse.Cloud.define('getCountryRiskStats', async (request) => {
  const user = request.user;
  const { serviceId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view country risk statistics');
  }

  try {
    const CountryRiskService = Parse.Object.extend('CountryRiskService');
    let query = new Parse.Query(CountryRiskService);

    if (serviceId) {
      query = query.equalTo('objectId', serviceId);
    }

    query.equalTo('isActive', true);
    const services = await query.find({ useMasterKey: true });

    const stats = {
      timestamp: new Date(),
      services: []
    };

    for (const service of services) {
      const serviceStats = await getCountryRiskServiceStatistics(service);
      stats.services.push(serviceStats);
    }

    return stats;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get country risk service statistics
 */
async function getCountryRiskServiceStatistics(service) {
  const serviceName = service.get('serviceName');
  const lastUpdated = service.get('lastUpdated');

  // Get assessment statistics
  const AuditLog = Parse.Object.extend('AuditLog');
  const assessmentQuery = new Parse.Query(AuditLog);
  assessmentQuery.equalTo('action', 'COUNTRY_RISK_ASSESSED');
  assessmentQuery.equalTo('details.serviceName', serviceName);
  assessmentQuery.greaterThanOrEqualTo('createdAt', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)); // Last 30 days
  const assessmentCount = await assessmentQuery.count({ useMasterKey: true });

  return {
    serviceId: service.id,
    serviceName,
    lastUpdated,
    assessmentsLast30Days: assessmentCount,
    status: lastUpdated ? 'up-to-date' : 'not-updated'
  };
}

/**
 * Schedule automatic country risk updates
 */
Parse.Cloud.define('scheduleCountryRiskUpdates', async (request) => {
  const user = request.user;
  const { serviceId, frequency } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to schedule country risk updates');
  }

  if (!serviceId || !frequency) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Service ID and frequency are required');
  }

  try {
    // Get country risk service
    const CountryRiskService = Parse.Object.extend('CountryRiskService');
    const query = new Parse.Query(CountryRiskService);
    const service = await query.get(serviceId, { useMasterKey: true });

    if (!service) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Country risk service not found');
    }

    // Validate frequency
    const validFrequencies = ['daily', 'weekly', 'monthly'];
    if (!validFrequencies.includes(frequency)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid frequency');
    }

    // Update service with new frequency
    service.set('updateFrequency', frequency);
    await service.save(null, { useMasterKey: true });

    // Schedule updates (in a real implementation, this would use a job scheduler)
    await scheduleCountryRiskUpdateJob(service, frequency);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'COUNTRY_RISK_UPDATES_SCHEDULED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      serviceId,
      serviceName: service.get('serviceName'),
      frequency
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      success: true,
      serviceId,
      frequency,
      message: 'Country risk updates scheduled successfully'
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Schedule country risk update job
 */
async function scheduleCountryRiskUpdateJob(service, frequency) {
  // In a real implementation, this would use a job scheduler like node-cron
  console.log(`Scheduling country risk updates for ${service.get('serviceName')} with frequency: ${frequency}`);
}
