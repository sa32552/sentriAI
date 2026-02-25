const Parse = require('parse/node');
const axios = require('axios');
const config = require('../config/parse_config');

// Cloud Functions for PEP Database Integration

/**
 * Configure PEP database connection
 */
Parse.Cloud.define('configurePEPDatabase', async (request) => {
  const user = request.user;
  const { databaseName, apiKey, apiEndpoint, updateFrequency } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to configure PEP databases');
  }

  if (!databaseName || !apiKey) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Database name and API key are required');
  }

  try {
    // Validate database name
    const validDatabases = ['WorldCheck', 'DowJones', 'LexisNexis', 'Bloomberg'];
    if (!validDatabases.includes(databaseName)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid database name');
    }

    // Create PEP database record
    const PEPDatabase = Parse.Object.extend('PEPDatabase');
    const database = new PEPDatabase();

    database.set('databaseName', databaseName);
    database.set('apiKey', apiKey);
    if (apiEndpoint) {
      database.set('apiEndpoint', apiEndpoint);
    }
    database.set('updateFrequency', updateFrequency || 'weekly');
    database.set('isActive', true);
    database.set('lastUpdated', null);
    database.set('createdBy', user.id);
    database.set('createdAt', new Date());

    await database.save(null, { useMasterKey: true });

    // Test connection
    const testResult = await testPEPDatabaseConnection(database);

    if (!testResult.success) {
      throw new Parse.Error(Parse.Error.CONNECTION_FAILED, 'Failed to connect to PEP database');
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'PEP_DATABASE_CONFIGURED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      databaseId: database.id,
      databaseName,
      updateFrequency
    });
    await auditLog.save(null, { useMasterKey: true });

    return database.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Test PEP database connection
 */
async function testPEPDatabaseConnection(database) {
  const databaseName = database.get('databaseName');
  const apiKey = database.get('apiKey');
  const apiEndpoint = database.get('apiEndpoint');

  try {
    // In a real implementation, this would call the actual database API
    // For now, we'll simulate the connection test
    console.log(`Testing connection to ${databaseName} PEP database`);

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
 * Search PEP database
 */
Parse.Cloud.define('searchPEPDatabase', async (request) => {
  const user = request.user;
  const { databaseName, searchTerm, searchType } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to search PEP databases');
  }

  if (!databaseName || !searchTerm) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Database name and search term are required');
  }

  try {
    // Get PEP database configuration
    const PEPDatabase = Parse.Object.extend('PEPDatabase');
    const query = new Parse.Query(PEPDatabase);
    query.equalTo('databaseName', databaseName);
    query.equalTo('isActive', true);
    const database = await query.first({ useMasterKey: true });

    if (!database) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'PEP database not configured');
    }

    // Perform search
    const searchResults = await performPEPSearch(database, searchTerm, searchType);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'PEP_DATABASE_SEARCHED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      databaseName,
      searchTerm,
      searchType,
      resultsCount: searchResults.length
    });
    await auditLog.save(null, { useMasterKey: true });

    return searchResults;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Perform PEP search
 */
async function performPEPSearch(database, searchTerm, searchType = 'name') {
  const databaseName = database.get('databaseName');
  const apiKey = database.get('apiKey');
  const apiEndpoint = database.get('apiEndpoint');

  try {
    // In a real implementation, this would call the actual database API
    // For now, we'll simulate the search

    // Simulate search results based on database name
    const mockResults = [];

    // Add some mock results for demonstration
    if (searchTerm.toLowerCase().includes('test')) {
      mockResults.push({
        id: 'PEP-1',
        name: 'Test Politician',
        position: 'Minister of Finance',
        country: 'XX',
        database: databaseName,
        category: 'Government Official',
        riskLevel: 'high',
        matchScore: 95
      });
    }

    return mockResults;
  } catch (error) {
    throw new Error(`PEP search failed: ${error.message}`);
  }
}

/**
 * Update PEP database
 */
Parse.Cloud.define('updatePEPDatabase', async (request) => {
  const user = request.user;
  const { databaseId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update PEP databases');
  }

  if (!databaseId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Database ID is required');
  }

  try {
    // Get PEP database
    const PEPDatabase = Parse.Object.extend('PEPDatabase');
    const query = new Parse.Query(PEPDatabase);
    const database = await query.get(databaseId, { useMasterKey: true });

    if (!database) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'PEP database not found');
    }

    // Update database
    const updateResult = await updatePEPData(database);

    // Update last updated timestamp
    database.set('lastUpdated', new Date());
    await database.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'PEP_DATABASE_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      databaseId,
      databaseName: database.get('databaseName'),
      recordsUpdated: updateResult.recordsUpdated,
      updateDuration: updateResult.duration
    });
    await auditLog.save(null, { useMasterKey: true });

    return updateResult;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update PEP data
 */
async function updatePEPData(database) {
  const startTime = Date.now();

  try {
    // In a real implementation, this would fetch and update the PEP data
    // from the actual database API

    // Simulate update
    const recordsUpdated = Math.floor(Math.random() * 50) + 20;
    const duration = Date.now() - startTime;

    return {
      success: true,
      recordsUpdated,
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
 * Get PEP database statistics
 */
Parse.Cloud.define('getPEPDatabaseStats', async (request) => {
  const user = request.user;
  const { databaseId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view PEP database statistics');
  }

  try {
    const PEPDatabase = Parse.Object.extend('PEPDatabase');
    let query = new Parse.Query(PEPDatabase);

    if (databaseId) {
      query = query.equalTo('objectId', databaseId);
    }

    query.equalTo('isActive', true);
    const databases = await query.find({ useMasterKey: true });

    const stats = {
      timestamp: new Date(),
      databases: []
    };

    for (const database of databases) {
      const databaseStats = await getPEPDatabaseStatistics(database);
      stats.databases.push(databaseStats);
    }

    return stats;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get PEP database statistics
 */
async function getPEPDatabaseStatistics(database) {
  const databaseName = database.get('databaseName');
  const lastUpdated = database.get('lastUpdated');

  // Get search statistics
  const AuditLog = Parse.Object.extend('AuditLog');
  const searchQuery = new Parse.Query(AuditLog);
  searchQuery.equalTo('action', 'PEP_DATABASE_SEARCHED');
  searchQuery.equalTo('details.databaseName', databaseName);
  searchQuery.greaterThanOrEqualTo('createdAt', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)); // Last 30 days
  const searchCount = await searchQuery.count({ useMasterKey: true });

  // Get match statistics
  const matchQuery = new Parse.Query(AuditLog);
  matchQuery.equalTo('action', 'PEP_CHECK_PERFORMED');
  matchQuery.equalTo('details.match', true);
  matchQuery.greaterThanOrEqualTo('createdAt', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)); // Last 30 days
  const matchCount = await matchQuery.count({ useMasterKey: true });

  return {
    databaseId: database.id,
    databaseName,
    lastUpdated,
    searchCountLast30Days: searchCount,
    matchCountLast30Days: matchCount,
    status: lastUpdated ? 'up-to-date' : 'not-updated'
  };
}

/**
 * Schedule automatic PEP database updates
 */
Parse.Cloud.define('schedulePEPUpdates', async (request) => {
  const user = request.user;
  const { databaseId, frequency } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to schedule PEP updates');
  }

  if (!databaseId || !frequency) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Database ID and frequency are required');
  }

  try {
    // Get PEP database
    const PEPDatabase = Parse.Object.extend('PEPDatabase');
    const query = new Parse.Query(PEPDatabase);
    const database = await query.get(databaseId, { useMasterKey: true });

    if (!database) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'PEP database not found');
    }

    // Validate frequency
    const validFrequencies = ['hourly', 'daily', 'weekly', 'monthly'];
    if (!validFrequencies.includes(frequency)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid update frequency');
    }

    // Update database with new frequency
    database.set('updateFrequency', frequency);
    await database.save(null, { useMasterKey: true });

    // Schedule update (in a real implementation, this would use a job scheduler)
    const scheduleResult = await schedulePEPDatabaseUpdate(database, frequency);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'PEP_UPDATES_SCHEDULED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      databaseId,
      databaseName: database.get('databaseName'),
      frequency,
      scheduleId: scheduleResult.scheduleId
    });
    await auditLog.save(null, { useMasterKey: true });

    return scheduleResult;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Schedule PEP database update
 */
async function schedulePEPDatabaseUpdate(database, frequency) {
  const databaseName = database.get('databaseName');

  // In a real implementation, this would use a job scheduler
  // like node-cron, Agenda, or cloud provider's scheduler

  // For now, we'll simulate scheduling
  const scheduleId = `pep-update-${databaseName}-${Date.now()}`;

  return {
    success: true,
    scheduleId,
    message: `PEP database updates scheduled with frequency: ${frequency}`
  };
}

/**
 * Get PEP database update history
 */
Parse.Cloud.define('getPEPUpdateHistory', async (request) => {
  const user = request.user;
  const { databaseId, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view PEP update history');
  }

  try {
    const AuditLog = Parse.Object.extend('AuditLog');
    const query = new Parse.Query(AuditLog);

    query.equalTo('action', 'PEP_DATABASE_UPDATED');

    if (databaseId) {
      query.equalTo('details.databaseId', databaseId);
    }

    query.descending('createdAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(log => log.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Configure PEP risk scoring
 */
Parse.Cloud.define('configurePEPRiskScoring', async (request) => {
  const user = request.user;
  const { 
    positionWeight, 
    countryRiskWeight, 
    categoryWeight, 
    exposureWeight,
    customRules 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to configure PEP risk scoring');
  }

  try {
    // Create or update PEP risk scoring configuration
    const PEPRiskScoring = Parse.Object.extend('PEPRiskScoring');
    const query = new Parse.Query(PEPRiskScoring);
    const existingConfig = await query.first({ useMasterKey: true });

    const configRecord = existingConfig || new PEPRiskScoring();

    if (positionWeight !== undefined) {
      configRecord.set('positionWeight', positionWeight);
    }
    if (countryRiskWeight !== undefined) {
      configRecord.set('countryRiskWeight', countryRiskWeight);
    }
    if (categoryWeight !== undefined) {
      configRecord.set('categoryWeight', categoryWeight);
    }
    if (exposureWeight !== undefined) {
      configRecord.set('exposureWeight', exposureWeight);
    }
    if (customRules) {
      configRecord.set('customRules', customRules);
    }
    configRecord.set('updatedBy', user.id);
    configRecord.set('updatedAt', new Date());

    await configRecord.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'PEP_RISK_SCORING_CONFIGURED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      configId: configRecord.id,
      positionWeight: configRecord.get('positionWeight'),
      countryRiskWeight: configRecord.get('countryRiskWeight'),
      categoryWeight: configRecord.get('categoryWeight'),
      exposureWeight: configRecord.get('exposureWeight')
    });
    await auditLog.save(null, { useMasterKey: true });

    return configRecord.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Calculate PEP risk score
 */
Parse.Cloud.define('calculatePEPRiskScore', async (request) => {
  const user = request.user;
  const { pepMatchId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!pepMatchId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'PEP match ID is required');
  }

  try {
    // Get PEP risk scoring configuration
    const PEPRiskScoring = Parse.Object.extend('PEPRiskScoring');
    const configQuery = new Parse.Query(PEPRiskScoring);
    const config = await configQuery.first({ useMasterKey: true });

    if (!config) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'PEP risk scoring configuration not found');
    }

    // Get PEP match
    const PEPMatch = Parse.Object.extend('PEPMatch');
    const matchQuery = new Parse.Query(PEPMatch);
    const pepMatch = await matchQuery.get(pepMatchId, { useMasterKey: true });

    if (!pepMatch) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'PEP match not found');
    }

    // Calculate risk score
    const riskScore = calculatePEPRisk(pepMatch, config);

    // Update PEP match with risk score
    pepMatch.set('riskScore', riskScore);
    pepMatch.set('riskCalculatedAt', new Date());
    await pepMatch.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'PEP_RISK_SCORE_CALCULATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      pepMatchId,
      riskScore
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      pepMatchId,
      riskScore,
      riskLevel: riskScore >= 80 ? 'critical' : riskScore >= 60 ? 'high' : riskScore >= 40 ? 'medium' : 'low'
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Calculate PEP risk
 */
function calculatePEPRisk(pepMatch, config) {
  const positionWeight = config.get('positionWeight') || 0.3;
  const countryRiskWeight = config.get('countryRiskWeight') || 0.2;
  const categoryWeight = config.get('categoryWeight') || 0.3;
  const exposureWeight = config.get('exposureWeight') || 0.2;

  let riskScore = 0;

  // Position risk
  const position = pepMatch.get('position') || '';
  const highRiskPositions = ['President', 'Prime Minister', 'Minister', 'Governor'];
  const positionRisk = highRiskPositions.some(p => position.includes(p)) ? 80 : 50;
  riskScore += positionRisk * positionWeight;

  // Country risk
  const country = pepMatch.get('country') || '';
  const highRiskCountries = ['XX', 'YY', 'ZZ'];
  const countryRisk = highRiskCountries.includes(country) ? 80 : 40;
  riskScore += countryRisk * countryRiskWeight;

  // Category risk
  const category = pepMatch.get('category') || '';
  const highRiskCategories = ['Government Official', 'Head of State', 'Senior Military Officer'];
  const categoryRisk = highRiskCategories.includes(category) ? 80 : 50;
  riskScore += categoryRisk * categoryWeight;

  // Exposure risk
  const exposure = pepMatch.get('exposure') || 'low';
  const exposureRisk = exposure === 'high' ? 80 : exposure === 'medium' ? 50 : 30;
  riskScore += exposureRisk * exposureWeight;

  return Math.min(100, Math.round(riskScore));
}
