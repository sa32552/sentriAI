const Parse = require('parse/node');
const axios = require('axios');
const config = require('../config/parse_config');

// Cloud Functions for External API Management

/**
 * Register external API
 */
Parse.Cloud.define('registerExternalAPI', async (request) => {
  const user = request.user;
  const { 
    apiName, 
    apiType, 
    baseUrl, 
    apiKey, 
    apiSecret,
    authenticationType,
    endpoints,
    rateLimit 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to register external APIs');
  }

  if (!apiName || !apiType || !baseUrl || !apiKey) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'API name, type, base URL and API key are required');
  }

  try {
    // Validate API type
    const validTypes = ['rest', 'graphql', 'soap', 'grpc'];
    if (!validTypes.includes(apiType)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid API type');
    }

    // Validate authentication type
    const validAuthTypes = ['api_key', 'bearer_token', 'oauth2', 'basic_auth'];
    if (!validAuthTypes.includes(authenticationType)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid authentication type');
    }

    // Create external API record
    const ExternalAPI = Parse.Object.extend('ExternalAPI');
    const externalAPI = new ExternalAPI();

    externalAPI.set('apiName', apiName);
    externalAPI.set('apiType', apiType);
    externalAPI.set('baseUrl', baseUrl);
    externalAPI.set('apiKey', apiKey);
    if (apiSecret) {
      externalAPI.set('apiSecret', apiSecret);
    }
    externalAPI.set('authenticationType', authenticationType || 'api_key');
    if (endpoints) {
      externalAPI.set('endpoints', endpoints);
    }
    if (rateLimit) {
      externalAPI.set('rateLimit', rateLimit);
    }
    externalAPI.set('isActive', true);
    externalAPI.set('registeredBy', user.id);
    externalAPI.set('registeredAt', new Date());

    await externalAPI.save(null, { useMasterKey: true });

    // Test API connection
    const testResult = await testExternalAPIConnection(externalAPI);

    if (!testResult.success) {
      throw new Parse.Error(Parse.Error.CONNECTION_FAILED, 'Failed to connect to external API');
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'EXTERNAL_API_REGISTERED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      apiId: externalAPI.id,
      apiName,
      apiType,
      baseUrl
    });
    await auditLog.save(null, { useMasterKey: true });

    return externalAPI.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Test external API connection
 */
async function testExternalAPIConnection(externalAPI) {
  const baseUrl = externalAPI.get('baseUrl');
  const apiKey = externalAPI.get('apiKey');
  const authenticationType = externalAPI.get('authenticationType');

  try {
    // Test connection based on authentication type
    const headers = {};
    switch (authenticationType) {
      case 'api_key':
        headers['X-API-Key'] = apiKey;
        break;
      case 'bearer_token':
        headers['Authorization'] = `Bearer ${apiKey}`;
        break;
      case 'basic_auth':
        const credentials = Buffer.from(`${apiKey}:${externalAPI.get('apiSecret')}`).toString('base64');
        headers['Authorization'] = `Basic ${credentials}`;
        break;
      case 'oauth2':
        headers['Authorization'] = `Bearer ${apiKey}`;
        break;
    }

    const response = await axios.get(baseUrl, {
      headers,
      timeout: 10000
    });

    return {
      success: true,
      message: 'API connection successful',
      statusCode: response.status
    };
  } catch (error) {
    return {
      success: false,
      message: error.message
    };
  }
}

/**
 * Get external APIs
 */
Parse.Cloud.define('getExternalAPIs', async (request) => {
  const user = request.user;
  const { apiType, isActive, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view external APIs');
  }

  try {
    const ExternalAPI = Parse.Object.extend('ExternalAPI');
    const query = new Parse.Query(ExternalAPI);

    if (apiType) {
      query.equalTo('apiType', apiType);
    }

    if (isActive !== undefined) {
      query.equalTo('isActive', isActive);
    }

    query.descending('registeredAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(api => ({
      id: api.id,
      apiName: api.get('apiName'),
      apiType: api.get('apiType'),
      baseUrl: api.get('baseUrl'),
      isActive: api.get('isActive'),
      registeredAt: api.get('registeredAt')
    }));
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Call external API
 */
Parse.Cloud.define('callExternalAPI', async (request) => {
  const user = request.user;
  const { apiId, endpoint, method, data, headers } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to call external APIs');
  }

  if (!apiId || !endpoint || !method) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'API ID, endpoint and method are required');
  }

  try {
    // Get external API
    const ExternalAPI = Parse.Object.extend('ExternalAPI');
    const query = new Parse.Query(ExternalAPI);
    const externalAPI = await query.get(apiId, { useMasterKey: true });

    if (!externalAPI) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'External API not found');
    }

    if (!externalAPI.get('isActive')) {
      throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'External API is not active');
    }

    // Call external API
    const result = await callAPI(externalAPI, endpoint, method, data, headers);

    // Create API call record
    const ExternalAPICall = Parse.Object.extend('ExternalAPICall');
    const apiCall = new ExternalAPICall();

    apiCall.set('apiId', apiId);
    apiCall.set('apiName', externalAPI.get('apiName'));
    apiCall.set('endpoint', endpoint);
    apiCall.set('method', method);
    apiCall.set('request', data);
    apiCall.set('response', result.data);
    apiCall.set('statusCode', result.status);
    apiCall.set('calledBy', user.id);
    apiCall.set('calledAt', new Date());

    await apiCall.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'EXTERNAL_API_CALLED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      apiId,
      apiName: externalAPI.get('apiName'),
      endpoint,
      method,
      statusCode: result.status
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      success: true,
      data: result.data,
      statusCode: result.status,
      calledAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Call API
 */
async function callAPI(externalAPI, endpoint, method, data, headers) {
  const baseUrl = externalAPI.get('baseUrl');
  const apiKey = externalAPI.get('apiKey');
  const apiSecret = externalAPI.get('apiSecret');
  const authenticationType = externalAPI.get('authenticationType');

  try {
    // Prepare headers based on authentication type
    const requestHeaders = {};
    switch (authenticationType) {
      case 'api_key':
        requestHeaders['X-API-Key'] = apiKey;
        break;
      case 'bearer_token':
        requestHeaders['Authorization'] = `Bearer ${apiKey}`;
        break;
      case 'basic_auth':
        const credentials = Buffer.from(`${apiKey}:${apiSecret}`).toString('base64');
        requestHeaders['Authorization'] = `Basic ${credentials}`;
        break;
      case 'oauth2':
        requestHeaders['Authorization'] = `Bearer ${apiKey}`;
        break;
    }

    // Add custom headers
    if (headers) {
      Object.assign(requestHeaders, headers);
    }

    // Make API call
    const response = await axios({
      method,
      url: `${baseUrl}${endpoint}`,
      data,
      headers: requestHeaders,
      timeout: 30000
    });

    return {
      success: true,
      data: response.data,
      status: response.status
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
      status: error.response?.status
    };
  }
}

/**
 * Get API call history
 */
Parse.Cloud.define('getExternalAPICallHistory', async (request) => {
  const user = request.user;
  const { apiId, startDate, endDate, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view API call history');
  }

  try {
    const ExternalAPICall = Parse.Object.extend('ExternalAPICall');
    const query = new Parse.Query(ExternalAPICall);

    if (apiId) {
      query.equalTo('apiId', apiId);
    }

    if (startDate) {
      query.greaterThanOrEqualTo('calledAt', new Date(startDate));
    }

    if (endDate) {
      query.lessThanOrEqualTo('calledAt', new Date(endDate));
    }

    query.descending('calledAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(call => ({
      id: call.id,
      apiId: call.get('apiId'),
      apiName: call.get('apiName'),
      endpoint: call.get('endpoint'),
      method: call.get('method'),
      statusCode: call.get('statusCode'),
      calledAt: call.get('calledAt')
    }));
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get API statistics
 */
Parse.Cloud.define('getExternalAPIStats', async (request) => {
  const user = request.user;
  const { apiId, startDate, endDate } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view API statistics');
  }

  try {
    const ExternalAPICall = Parse.Object.extend('ExternalAPICall');
    const query = new Parse.Query(ExternalAPICall);

    if (apiId) {
      query.equalTo('apiId', apiId);
    }

    if (startDate) {
      query.greaterThanOrEqualTo('calledAt', new Date(startDate));
    }
    if (endDate) {
      query.lessThanOrEqualTo('calledAt', new Date(endDate));
    }

    const calls = await query.find({ useMasterKey: true });

    // Calculate statistics
    const stats = {
      totalCalls: calls.length,
      byMethod: {},
      byStatusCode: {},
      byAPI: {},
      averageResponseTime: 0,
      successRate: 0
    };

    let successCount = 0;
    for (const call of calls) {
      const method = call.get('method');
      const statusCode = call.get('statusCode');
      const apiName = call.get('apiName');

      stats.byMethod[method] = (stats.byMethod[method] || 0) + 1;
      stats.byStatusCode[statusCode] = (stats.byStatusCode[statusCode] || 0) + 1;
      stats.byAPI[apiName] = (stats.byAPI[apiName] || 0) + 1;

      if (statusCode >= 200 && statusCode < 300) {
        successCount++;
      }
    }

    stats.successRate = (successCount / calls.length) * 100;

    return {
      ...stats,
      generatedAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});
