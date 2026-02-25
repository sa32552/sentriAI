const Parse = require('parse/node');
const axios = require('axios');
const config = require('../config/parse_config');

// Cloud Functions for Sanctions Database Integration

/**
 * Configure sanctions database connection
 */
Parse.Cloud.define('configureSanctionsDatabase', async (request) => {
  const user = request.user;
  const { databaseName, apiKey, apiEndpoint, updateFrequency } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to configure sanctions databases');
  }

  if (!databaseName || !apiKey) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Database name and API key are required');
  }

  try {
    // Validate database name
    const validDatabases = ['OFAC', 'EU', 'UN', 'UK', 'FATF'];
    if (!validDatabases.includes(databaseName)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid database name');
    }

    // Create sanctions database record
    const SanctionsDatabase = Parse.Object.extend('SanctionsDatabase');
    const database = new SanctionsDatabase();

    database.set('databaseName', databaseName);
    database.set('apiKey', apiKey);
    if (apiEndpoint) {
      database.set('apiEndpoint', apiEndpoint);
    }
    database.set('updateFrequency', updateFrequency || 'daily');
    database.set('isActive', true);
    database.set('lastUpdated', null);
    database.set('createdBy', user.id);
    database.set('createdAt', new Date());

    await database.save(null, { useMasterKey: true });

    // Test connection
    const testResult = await testSanctionsDatabaseConnection(database);

    if (!testResult.success) {
      throw new Parse.Error(Parse.Error.CONNECTION_FAILED, 'Failed to connect to sanctions database');
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SANCTIONS_DATABASE_CONFIGURED');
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
 * Test sanctions database connection
 */
async function testSanctionsDatabaseConnection(database) {
  const databaseName = database.get('databaseName');
  const apiKey = database.get('apiKey');
  const apiEndpoint = database.get('apiEndpoint');

  try {
    // In a real implementation, this would call the actual database API
    // For now, we'll simulate the connection test
    console.log(`Testing connection to ${databaseName} sanctions database`);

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
 * Search sanctions database
 */
Parse.Cloud.define('searchSanctionsDatabase', async (request) => {
  const user = request.user;
  const { databaseName, searchTerm, searchType } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to search sanctions databases');
  }

  if (!databaseName || !searchTerm) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Database name and search term are required');
  }

  try {
    // Get sanctions database configuration
    const SanctionsDatabase = Parse.Object.extend('SanctionsDatabase');
    const query = new Parse.Query(SanctionsDatabase);
    query.equalTo('databaseName', databaseName);
    query.equalTo('isActive', true);
    const database = await query.first({ useMasterKey: true });

    if (!database) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Sanctions database not configured');
    }

    // Perform search
    const searchResults = await performSanctionsSearch(database, searchTerm, searchType);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SANCTIONS_DATABASE_SEARCHED');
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
 * Perform sanctions search
 */
async function performSanctionsSearch(database, searchTerm, searchType = 'name') {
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
        id: 'SDN-1',
        name: 'Test Sanctioned Entity',
        type: 'Entity',
        country: 'XX',
        list: databaseName,
        program: 'Sanctions Program',
        matchScore: 95
      });
    }

    return mockResults;
  } catch (error) {
    throw new Error(`Sanctions search failed: ${error.message}`);
  }
}

/**
 * Update sanctions database
 */
Parse.Cloud.define('updateSanctionsDatabase', async (request) => {
  const user = request.user;
  const { databaseId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update sanctions databases');
  }

  if (!databaseId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Database ID is required');
  }

  try {
    // Get sanctions database
    const SanctionsDatabase = Parse.Object.extend('SanctionsDatabase');
    const query = new Parse.Query(SanctionsDatabase);
    const database = await query.get(databaseId, { useMasterKey: true });

    if (!database) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Sanctions database not found');
    }

    // Update database
    const updateResult = await updateSanctionsData(database);

    // Update last updated timestamp
    database.set('lastUpdated', new Date());
    await database.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SANCTIONS_DATABASE_UPDATED');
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
 * Update sanctions data
 */
async function updateSanctionsData(database) {
  const startTime = Date.now();

  try {
    // In a real implementation, this would fetch and update the sanctions data
    // from the actual database API

    // Simulate update
    const recordsUpdated = Math.floor(Math.random() * 100) + 50;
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
 * Get sanctions database statistics
 */
Parse.Cloud.define('getSanctionsDatabaseStats', async (request) => {
  const user = request.user;
  const { databaseId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view sanctions database statistics');
  }

  try {
    const SanctionsDatabase = Parse.Object.extend('SanctionsDatabase');
    let query = new Parse.Query(SanctionsDatabase);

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
      const databaseStats = await getDatabaseStatistics(database);
      stats.databases.push(databaseStats);
    }

    return stats;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get database statistics
 */
async function getDatabaseStatistics(database) {
  const databaseName = database.get('databaseName');
  const lastUpdated = database.get('lastUpdated');

  // Get search statistics
  const AuditLog = Parse.Object.extend('AuditLog');
  const searchQuery = new Parse.Query(AuditLog);
  searchQuery.equalTo('action', 'SANCTIONS_DATABASE_SEARCHED');
  searchQuery.equalTo('details.databaseName', databaseName);
  searchQuery.greaterThanOrEqualTo('createdAt', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)); // Last 30 days
  const searchCount = await searchQuery.count({ useMasterKey: true });

  // Get match statistics
  const matchQuery = new Parse.Query(AuditLog);
  matchQuery.equalTo('action', 'SANCTIONS_CHECK_PERFORMED');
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
 * Schedule automatic sanctions database updates
 */
Parse.Cloud.define('scheduleSanctionsUpdates', async (request) => {
  const user = request.user;
  const { databaseId, frequency } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to schedule sanctions updates');
  }

  if (!databaseId || !frequency) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Database ID and frequency are required');
  }

  try {
    // Get sanctions database
    const SanctionsDatabase = Parse.Object.extend('SanctionsDatabase');
    const query = new Parse.Query(SanctionsDatabase);
    const database = await query.get(databaseId, { useMasterKey: true });

    if (!database) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Sanctions database not found');
    }

    // Update update frequency
    database.set('updateFrequency', frequency);
    await database.save(null, { useMasterKey: true });

    // Schedule update (in a real implementation, this would use a job scheduler)
    await scheduleDatabaseUpdate(database, frequency);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SANCTIONS_UPDATES_SCHEDULED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      databaseId,
      databaseName: database.get('databaseName'),
      frequency
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      success: true,
      message: 'Sanctions database updates scheduled successfully'
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Schedule database update
 */
async function scheduleDatabaseUpdate(database, frequency) {
  // In a real implementation, this would use a job scheduler
  // like node-cron, AWS CloudWatch Events, etc.
  console.log(`Scheduling ${database.get('databaseName')} database updates with frequency: ${frequency}`);
}

/**
 * Check user against all configured sanctions databases
 */
Parse.Cloud.define('checkUserAgainstSanctions', async (request) => {
  const user = request.user;
  const { userId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to check users against sanctions');
  }

  if (!userId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'User ID is required');
  }

  try {
    // Get user
    const userQuery = new Parse.Query(Parse.User);
    const targetUser = await userQuery.get(userId, { useMasterKey: true });

    if (!targetUser) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'User not found');
    }

    // Get all active sanctions databases
    const SanctionsDatabase = Parse.Object.extend('SanctionsDatabase');
    const dbQuery = new Parse.Query(SanctionsDatabase);
    dbQuery.equalTo('isActive', true);
    const databases = await dbQuery.find({ useMasterKey: true });

    const results = {
      userId,
      userName: `${targetUser.get('firstName') || ''} ${targetUser.get('lastName') || ''}`,
      databasesChecked: [],
      matches: []
    };

    // Check against each database
    for (const database of databases) {
      const databaseResult = await checkAgainstDatabase(database, targetUser);
      results.databasesChecked.push({
        databaseName: database.get('databaseName'),
        checked: true,
        matchFound: databaseResult.matchFound
      });

      if (databaseResult.matchFound) {
        results.matches.push(databaseResult);
      }
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'USER_CHECKED_AGAINST_SANCTIONS');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      targetUserId: userId,
      databasesChecked: results.databasesChecked.length,
      matchesFound: results.matches.length
    });
    await auditLog.save(null, { useMasterKey: true });

    return results;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Check against database
 */
async function checkAgainstDatabase(database, targetUser) {
  const databaseName = database.get('databaseName');
  const firstName = targetUser.get('firstName') || '';
  const lastName = targetUser.get('lastName') || '';
  const fullName = `${firstName} ${lastName}`.toLowerCase();

  try {
    // Perform search
    const searchResults = await performSanctionsSearch(
      database, 
      fullName, 
      'name'
    );

    return {
      databaseName,
      matchFound: searchResults.length > 0,
      matches: searchResults
    };
  } catch (error) {
    return {
      databaseName,
      matchFound: false,
      error: error.message
    };
  }
}

/**
 * Get sanctions database updates history
 */
Parse.Cloud.define('getSanctionsUpdateHistory', async (request) => {
  const user = request.user;
  const { databaseId, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view sanctions update history');
  }

  try {
    const AuditLog = Parse.Object.extend('AuditLog');
    const query = new Parse.Query(AuditLog);
    query.equalTo('action', 'SANCTIONS_DATABASE_UPDATED');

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
