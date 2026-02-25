const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Scalability

/**
 * Get system capacity metrics
 */
Parse.Cloud.define('getCapacityMetrics', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view capacity metrics');
  }

  try {
    const metrics = {
      timestamp: new Date(),
      database: await getDatabaseCapacity(),
      storage: await getStorageCapacity(),
      api: await getAPICapacity(),
      processing: await getProcessingCapacity()
    };

    return metrics;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get database capacity
 */
async function getDatabaseCapacity() {
  try {
    const capacity = {
      status: 'healthy',
      metrics: {}
    };

    // Get user count
    const userQuery = new Parse.Query(Parse.User);
    const userCount = await userQuery.count({ useMasterKey: true });
    capacity.metrics.userCount = userCount;

    // Get transaction count
    const Transaction = Parse.Object.extend('Transaction');
    const transactionQuery = new Parse.Query(Transaction);
    const transactionCount = await transactionQuery.count({ useMasterKey: true });
    capacity.metrics.transactionCount = transactionCount;

    // Get alert count
    const Alert = Parse.Object.extend('Alert');
    const alertQuery = new Parse.Query(Alert);
    const alertCount = await alertQuery.count({ useMasterKey: true });
    capacity.metrics.alertCount = alertCount;

    // Get case count
    const Case = Parse.Object.extend('Case');
    const caseQuery = new Parse.Query(Case);
    const caseCount = await caseQuery.count({ useMasterKey: true });
    capacity.metrics.caseCount = caseCount;

    // Calculate database size (in a real implementation, this would query the database directly)
    capacity.metrics.estimatedSize = (userCount * 0.001) + (transactionCount * 0.01) + (alertCount * 0.005) + (caseCount * 0.01); // Estimated in MB

    // Determine status based on metrics
    if (capacity.metrics.estimatedSize > 10000) { // > 10GB
      capacity.status = 'critical';
    } else if (capacity.metrics.estimatedSize > 5000) { // > 5GB
      capacity.status = 'warning';
    }

    return capacity;
  } catch (error) {
    return {
      status: 'critical',
      message: `Database capacity check failed: ${error.message}`
    };
  }
}

/**
 * Get storage capacity
 */
async function getStorageCapacity() {
  try {
    const capacity = {
      status: 'healthy',
      metrics: {}
    };

    // Get file storage usage
    const fs = require('fs');
    const path = require('path');
    const uploadsDir = path.join(__dirname, '../public/uploads');

    if (fs.existsSync(uploadsDir)) {
      const getDirSize = (dirPath) => {
        let size = 0;
        const files = fs.readdirSync(dirPath);
        for (const file of files) {
          const filePath = path.join(dirPath, file);
          const stats = fs.statSync(filePath);
          if (stats.isDirectory()) {
            size += getDirSize(filePath);
          } else {
            size += stats.size;
          }
        }
        return size;
      };

      capacity.metrics.usedStorage = getDirSize(uploadsDir);
      capacity.metrics.usedStorageMB = capacity.metrics.usedStorage / (1024 * 1024);
    } else {
      capacity.metrics.usedStorage = 0;
      capacity.metrics.usedStorageMB = 0;
    }

    // In a real implementation, you would get the total storage from your cloud provider
    capacity.metrics.totalStorage = 100 * 1024 * 1024 * 1024; // 100GB
    capacity.metrics.totalStorageMB = 102400;
    capacity.metrics.availableStorage = capacity.metrics.totalStorage - capacity.metrics.usedStorage;
    capacity.metrics.availableStorageMB = capacity.metrics.availableStorage / (1024 * 1024);
    capacity.metrics.usagePercentage = (capacity.metrics.usedStorage / capacity.metrics.totalStorage) * 100;

    // Determine status based on usage
    if (capacity.metrics.usagePercentage > 90) {
      capacity.status = 'critical';
    } else if (capacity.metrics.usagePercentage > 75) {
      capacity.status = 'warning';
    }

    return capacity;
  } catch (error) {
    return {
      status: 'warning',
      message: `Storage capacity check failed: ${error.message}`
    };
  }
}

/**
 * Get API capacity
 */
async function getAPICapacity() {
  try {
    const capacity = {
      status: 'healthy',
      metrics: {}
    };

    // Get API request statistics
    const AuditLog = Parse.Object.extend('AuditLog');
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

    const apiRequestQuery = new Parse.Query(AuditLog);
    apiRequestQuery.greaterThanOrEqualTo('createdAt', oneHourAgo);
    apiRequestQuery.equalTo('action', 'API_REQUEST');
    const apiRequestCount = await apiRequestQuery.count({ useMasterKey: true });

    capacity.metrics.requestsPerHour = apiRequestCount;
    capacity.metrics.requestsPerMinute = apiRequestCount / 60;
    capacity.metrics.requestsPerSecond = apiRequestCount / 3600;

    // Calculate capacity based on limits
    const maxRequestsPerHour = 100000; // Example limit
    capacity.metrics.maxRequestsPerHour = maxRequestsPerHour;
    capacity.metrics.usagePercentage = (apiRequestCount / maxRequestsPerHour) * 100;

    // Determine status based on usage
    if (capacity.metrics.usagePercentage > 90) {
      capacity.status = 'critical';
    } else if (capacity.metrics.usagePercentage > 75) {
      capacity.status = 'warning';
    }

    return capacity;
  } catch (error) {
    return {
      status: 'warning',
      message: `API capacity check failed: ${error.message}`
    };
  }
}

/**
 * Get processing capacity
 */
async function getProcessingCapacity() {
  try {
    const capacity = {
      status: 'healthy',
      metrics: {}
    };

    // Get processing statistics
    const os = require('os');
    capacity.metrics.cpuCores = os.cpus().length;
    capacity.metrics.totalMemory = os.totalmem();
    capacity.metrics.freeMemory = os.freemem();
    capacity.metrics.usedMemory = capacity.metrics.totalMemory - capacity.metrics.freeMemory;
    capacity.metrics.memoryUsagePercentage = (capacity.metrics.usedMemory / capacity.metrics.totalMemory) * 100;

    // Get process statistics
    capacity.metrics.processUptime = process.uptime();
    capacity.metrics.systemUptime = os.uptime();

    // Determine status based on metrics
    if (capacity.metrics.memoryUsagePercentage > 90) {
      capacity.status = 'critical';
    } else if (capacity.metrics.memoryUsagePercentage > 75) {
      capacity.status = 'warning';
    }

    return capacity;
  } catch (error) {
    return {
      status: 'critical',
      message: `Processing capacity check failed: ${error.message}`
    };
  }
}

/**
 * Auto-scale system resources
 */
Parse.Cloud.define('autoScale', async (request) => {
  const user = request.user;
  const { resource, action, targetCapacity } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to auto-scale');
  }

  if (!resource || !action) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Resource and action are required');
  }

  try {
    const result = await performAutoScaling(resource, action, targetCapacity);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'AUTO_SCALE_PERFORMED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      resource,
      action,
      targetCapacity,
      result
    });
    await auditLog.save(null, { useMasterKey: true });

    return result;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Perform auto-scaling
 */
async function performAutoScaling(resource, action, targetCapacity) {
  const validResources = ['database', 'storage', 'api', 'processing'];
  const validActions = ['scale_up', 'scale_down', 'scale_to'];

  if (!validResources.includes(resource)) {
    throw new Error(`Invalid resource: ${resource}`);
  }

  if (!validActions.includes(action)) {
    throw new Error(`Invalid action: ${action}`);
  }

  const result = {
    resource,
    action,
    timestamp: new Date(),
    status: 'success',
    details: {}
  };

  switch (resource) {
    case 'database':
      result.details = await scaleDatabase(action, targetCapacity);
      break;
    case 'storage':
      result.details = await scaleStorage(action, targetCapacity);
      break;
    case 'api':
      result.details = await scaleAPI(action, targetCapacity);
      break;
    case 'processing':
      result.details = await scaleProcessing(action, targetCapacity);
      break;
  }

  return result;
}

/**
 * Scale database
 */
async function scaleDatabase(action, targetCapacity) {
  // In a real implementation, this would interact with your database provider
  // to scale the database up or down

  const details = {
    currentCapacity: 'medium',
    targetCapacity: targetCapacity || 'large',
    estimatedDowntime: '5 minutes',
    estimatedCost: '$50/month'
  };

  switch (action) {
    case 'scale_up':
      details.message = 'Database scaling up initiated';
      break;
    case 'scale_down':
      details.message = 'Database scaling down initiated';
      break;
    case 'scale_to':
      details.message = `Database scaling to ${targetCapacity} initiated`;
      break;
  }

  return details;
}

/**
 * Scale storage
 */
async function scaleStorage(action, targetCapacity) {
  // In a real implementation, this would interact with your storage provider
  // to scale the storage up or down

  const details = {
    currentCapacity: '100GB',
    targetCapacity: targetCapacity || '200GB',
    estimatedDowntime: '0 minutes',
    estimatedCost: '$20/month'
  };

  switch (action) {
    case 'scale_up':
      details.message = 'Storage scaling up initiated';
      break;
    case 'scale_down':
      details.message = 'Storage scaling down initiated';
      break;
    case 'scale_to':
      details.message = `Storage scaling to ${targetCapacity} initiated`;
      break;
  }

  return details;
}

/**
 * Scale API
 */
async function scaleAPI(action, targetCapacity) {
  // In a real implementation, this would interact with your API gateway
  // or load balancer to scale the API up or down

  const details = {
    currentInstances: 2,
    targetInstances: targetCapacity || 4,
    estimatedDowntime: '0 minutes',
    estimatedCost: '$30/month'
  };

  switch (action) {
    case 'scale_up':
      details.message = 'API scaling up initiated';
      break;
    case 'scale_down':
      details.message = 'API scaling down initiated';
      break;
    case 'scale_to':
      details.message = `API scaling to ${targetCapacity} instances initiated`;
      break;
  }

  return details;
}

/**
 * Scale processing
 */
async function scaleProcessing(action, targetCapacity) {
  // In a real implementation, this would interact with your processing
  // infrastructure to scale it up or down

  const details = {
    currentCapacity: '4 cores',
    targetCapacity: targetCapacity || '8 cores',
    estimatedDowntime: '2 minutes',
    estimatedCost: '$40/month'
  };

  switch (action) {
    case 'scale_up':
      details.message = 'Processing scaling up initiated';
      break;
    case 'scale_down':
      details.message = 'Processing scaling down initiated';
      break;
    case 'scale_to':
      details.message = `Processing scaling to ${targetCapacity} initiated`;
      break;
  }

  return details;
}

/**
 * Configure auto-scaling rules
 */
Parse.Cloud.define('configureAutoScaling', async (request) => {
  const user = request.user;
  const { resource, scaleUpThreshold, scaleDownThreshold, minCapacity, maxCapacity } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to configure auto-scaling');
  }

  if (!resource) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Resource is required');
  }

  try {
    // Create or update auto-scaling configuration
    const AutoScalingConfig = Parse.Object.extend('AutoScalingConfig');
    const query = new Parse.Query(AutoScalingConfig);
    query.equalTo('resource', resource);
    const existingConfig = await query.first({ useMasterKey: true });

    let configRecord;
    if (existingConfig) {
      configRecord = existingConfig;
    } else {
      configRecord = new AutoScalingConfig();
      configRecord.set('resource', resource);
    }

    if (scaleUpThreshold !== undefined) {
      configRecord.set('scaleUpThreshold', scaleUpThreshold);
    }

    if (scaleDownThreshold !== undefined) {
      configRecord.set('scaleDownThreshold', scaleDownThreshold);
    }

    if (minCapacity !== undefined) {
      configRecord.set('minCapacity', minCapacity);
    }

    if (maxCapacity !== undefined) {
      configRecord.set('maxCapacity', maxCapacity);
    }

    configRecord.set('updatedBy', user.id);
    configRecord.set('updatedAt', new Date());

    await configRecord.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'AUTO_SCALING_CONFIGURED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      resource,
      scaleUpThreshold,
      scaleDownThreshold,
      minCapacity,
      maxCapacity
    });
    await auditLog.save(null, { useMasterKey: true });

    return configRecord.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get auto-scaling configurations
 */
Parse.Cloud.define('getAutoScalingConfigs', async (request) => {
  const user = request.user;
  const { resource } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view auto-scaling configurations');
  }

  try {
    const AutoScalingConfig = Parse.Object.extend('AutoScalingConfig');
    const query = new Parse.Query(AutoScalingConfig);

    if (resource) {
      query.equalTo('resource', resource);
    }

    const results = await query.find({ useMasterKey: true });
    return results.map(c => c.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});
