const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Frontend Configuration Management

/**
 * Get frontend configuration
 */
Parse.Cloud.define('getFrontendConfig', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const FrontendConfig = Parse.Object.extend('FrontendConfig');
    const query = new Parse.Query(FrontendConfig);
    query.limit(1);
    const config = await query.first({ useMasterKey: true });

    if (!config) {
      // Create default frontend configuration
      const defaultConfig = await createDefaultFrontendConfig(user);
      return defaultConfig;
    }

    return config.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Create default frontend configuration
 */
async function createDefaultFrontendConfig(user) {
  const FrontendConfig = Parse.Object.extend('FrontendConfig');
  const config = new FrontendConfig();

  config.set('general', {
    appName: 'SentriAI',
    version: '1.0.0',
    environment: 'production',
    timezone: 'UTC',
    language: 'en'
  });

  config.set('ui', {
    theme: 'light',
    density: 'comfortable',
    direction: 'ltr',
    animations: true,
    transitions: true
  });

  config.set('features', {
    dashboard: {
      enabled: true,
      widgets: ['transactions', 'alerts', 'cases', 'reports', 'compliance']
    },
    transactions: {
      enabled: true,
      filters: true,
      export: true,
      bulkActions: true
    },
    alerts: {
      enabled: true,
      notifications: true,
      autoRefresh: true,
      refreshInterval: 60000 // 1 minute
    },
    cases: {
      enabled: true,
      assignment: true,
      collaboration: true,
      timeline: true
    },
    reports: {
      enabled: true,
      scheduledReports: true,
      exportFormats: ['pdf', 'excel', 'csv']
    },
    compliance: {
      enabled: true,
      riskAssessment: true,
      amlMonitoring: true,
      kycVerification: true
    }
  });

  config.set('performance', {
    lazyLoading: true,
    virtualScrolling: true,
    caching: true,
    cacheDuration: 300000, // 5 minutes
    prefetch: true
  });

  config.set('security', {
    sessionTimeout: 3600000, // 1 hour
    mfaRequired: false,
    passwordPolicy: {
      minLength: 8,
      requireUppercase: true,
      requireLowercase: true,
      requireNumbers: true,
      requireSpecialChars: false
    }
  });

  config.set('integrations', {
    stripe: {
      enabled: false,
      testMode: true
    },
    sanctions: {
      enabled: false,
      provider: ''
    },
    pep: {
      enabled: false,
      provider: ''
    }
  });

  config.set('createdBy', user.id);
  config.set('createdAt', new Date());

  await config.save(null, { useMasterKey: true });

  // Create audit log
  const AuditLog = Parse.Object.extend('AuditLog');
  const auditLog = new AuditLog();
  auditLog.set('action', 'FRONTEND_CONFIG_CREATED');
  auditLog.set('userId', user.id);
  auditLog.set('userEmail', user.getEmail());
  auditLog.set('details', {
    configId: config.id
  });
  await auditLog.save(null, { useMasterKey: true });

  return config.toJSON();
}

/**
 * Update frontend configuration
 */
Parse.Cloud.define('updateFrontendConfig', async (request) => {
  const user = request.user;
  const { general, ui, features, performance, security, integrations } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update frontend configuration');
  }

  try {
    const FrontendConfig = Parse.Object.extend('FrontendConfig');
    const query = new Parse.Query(FrontendConfig);
    const config = await query.first({ useMasterKey: true });

    if (!config) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Frontend configuration not found');
    }

    const oldValues = {
      general: config.get('general'),
      ui: config.get('ui'),
      features: config.get('features'),
      performance: config.get('performance'),
      security: config.get('security'),
      integrations: config.get('integrations')
    };

    // Update configuration sections
    if (general) {
      config.set('general', { ...oldValues.general, ...general });
    }

    if (ui) {
      config.set('ui', { ...oldValues.ui, ...ui });
    }

    if (features) {
      config.set('features', { ...oldValues.features, ...features });
    }

    if (performance) {
      config.set('performance', { ...oldValues.performance, ...performance });
    }

    if (security) {
      config.set('security', { ...oldValues.security, ...security });
    }

    if (integrations) {
      config.set('integrations', { ...oldValues.integrations, ...integrations });
    }

    config.set('updatedBy', user.id);
    config.set('updatedAt', new Date());

    await config.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'FRONTEND_CONFIG_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      configId: config.id,
      changes: {
        general: !!general,
        ui: !!ui,
        features: !!features,
        performance: !!performance,
        security: !!security,
        integrations: !!integrations
      }
    });
    await auditLog.save(null, { useMasterKey: true });

    return config.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Reset frontend configuration
 */
Parse.Cloud.define('resetFrontendConfig', async (request) => {
  const user = request.user;
  const { section } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to reset frontend configuration');
  }

  try {
    const FrontendConfig = Parse.Object.extend('FrontendConfig');
    const query = new Parse.Query(FrontendConfig);
    const config = await query.first({ useMasterKey: true });

    if (!config) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Frontend configuration not found');
    }

    if (section) {
      // Reset specific section
      const defaultConfig = await createDefaultFrontendConfig(user);
      switch (section) {
        case 'general':
          config.set('general', defaultConfig.general);
          break;
        case 'ui':
          config.set('ui', defaultConfig.ui);
          break;
        case 'features':
          config.set('features', defaultConfig.features);
          break;
        case 'performance':
          config.set('performance', defaultConfig.performance);
          break;
        case 'security':
          config.set('security', defaultConfig.security);
          break;
        case 'integrations':
          config.set('integrations', defaultConfig.integrations);
          break;
        default:
          throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid section');
      }
    } else {
      // Reset entire configuration
      const defaultConfig = await createDefaultFrontendConfig(user);
      config.set('general', defaultConfig.general);
      config.set('ui', defaultConfig.ui);
      config.set('features', defaultConfig.features);
      config.set('performance', defaultConfig.performance);
      config.set('security', defaultConfig.security);
      config.set('integrations', defaultConfig.integrations);
    }

    config.set('updatedBy', user.id);
    config.set('updatedAt', new Date());

    await config.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'FRONTEND_CONFIG_RESET');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      section: section || 'all'
    });
    await auditLog.save(null, { useMasterKey: true });

    return { success: true };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Export frontend configuration
 */
Parse.Cloud.define('exportFrontendConfig', async (request) => {
  const user = request.user;
  const { format } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to export frontend configuration');
  }

  if (!format) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Format is required');
  }

  try {
    const FrontendConfig = Parse.Object.extend('FrontendConfig');
    const query = new Parse.Query(FrontendConfig);
    const config = await query.first({ useMasterKey: true });

    if (!config) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Frontend configuration not found');
    }

    // Format export data
    let exportData;
    switch (format.toLowerCase()) {
      case 'json':
        exportData = JSON.stringify(config.toJSON(), null, 2);
        break;
      case 'yaml':
        exportData = configToYAML(config.toJSON());
        break;
      default:
        throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid format');
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'FRONTEND_CONFIG_EXPORTED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      format
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      format,
      data: exportData,
      exportedAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Convert config to YAML
 */
function configToYAML(config) {
  let yaml = '# Frontend Configuration\n\n';

  // General configuration
  yaml += 'general:\n';
  for (const [key, value] of Object.entries(config.general)) {
    yaml += `  ${key}: ${JSON.stringify(value)}\n`;
  }

  // UI configuration
  yaml += '\nui:\n';
  for (const [key, value] of Object.entries(config.ui)) {
    yaml += `  ${key}: ${JSON.stringify(value)}\n`;
  }

  // Features configuration
  yaml += '\nfeatures:\n';
  for (const [key, value] of Object.entries(config.features)) {
    yaml += `  ${key}:\n`;
    for (const [featureKey, featureValue] of Object.entries(value)) {
      yaml += `    ${featureKey}: ${JSON.stringify(featureValue)}\n`;
    }
  }

  // Performance configuration
  yaml += '\nperformance:\n';
  for (const [key, value] of Object.entries(config.performance)) {
    yaml += `  ${key}: ${JSON.stringify(value)}\n`;
  }

  // Security configuration
  yaml += '\nsecurity:\n';
  for (const [key, value] of Object.entries(config.security)) {
    yaml += `  ${key}:\n`;
    if (typeof value === 'object') {
      for (const [securityKey, securityValue] of Object.entries(value)) {
        yaml += `    ${securityKey}: ${JSON.stringify(securityValue)}\n`;
      }
    } else {
      yaml += `  ${key}: ${JSON.stringify(value)}\n`;
    }
  }

  // Integrations configuration
  yaml += '\nintegrations:\n';
  for (const [key, value] of Object.entries(config.integrations)) {
    yaml += `  ${key}:\n`;
    for (const [integrationKey, integrationValue] of Object.entries(value)) {
      yaml += `    ${integrationKey}: ${JSON.stringify(integrationValue)}\n`;
    }
  }

  return yaml;
}

/**
 * Import frontend configuration
 */
Parse.Cloud.define('importFrontendConfig', async (request) => {
  const user = request.user;
  const { format, data } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to import frontend configuration');
  }

  if (!format || !data) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Format and data are required');
  }

  try {
    // Parse data based on format
    let configData;
    switch (format.toLowerCase()) {
      case 'json':
        configData = JSON.parse(data);
        break;
      case 'yaml':
        configData = yamlToConfig(data);
        break;
      default:
        throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid format');
    }

    // Get existing config
    const FrontendConfig = Parse.Object.extend('FrontendConfig');
    const query = new Parse.Query(FrontendConfig);
    const config = await query.first({ useMasterKey: true });

    if (!config) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Frontend configuration not found');
    }

    // Update configuration
    config.set('general', configData.general);
    config.set('ui', configData.ui);
    config.set('features', configData.features);
    config.set('performance', configData.performance);
    config.set('security', configData.security);
    config.set('integrations', configData.integrations);
    config.set('updatedBy', user.id);
    config.set('updatedAt', new Date());

    await config.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'FRONTEND_CONFIG_IMPORTED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      format
    });
    await auditLog.save(null, { useMasterKey: true });

    return config.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Convert YAML to config
 */
function yamlToConfig(yaml) {
  // In a real implementation, this would use a YAML parser
  // For now, we'll return a mock config
  return {
    general: {
      appName: 'SentriAI',
      version: '1.0.0',
      environment: 'production',
      timezone: 'UTC',
      language: 'en'
    },
    ui: {
      theme: 'light',
      density: 'comfortable',
      direction: 'ltr',
      animations: true,
      transitions: true
    },
    features: {
      dashboard: {
        enabled: true,
        widgets: ['transactions', 'alerts', 'cases', 'reports', 'compliance']
      },
      transactions: {
        enabled: true,
        filters: true,
        export: true,
        bulkActions: true
      },
      alerts: {
        enabled: true,
        notifications: true,
        autoRefresh: true,
        refreshInterval: 60000
      },
      cases: {
        enabled: true,
        assignment: true,
        collaboration: true,
        timeline: true
      },
      reports: {
        enabled: true,
        scheduledReports: true,
        exportFormats: ['pdf', 'excel', 'csv']
      },
      compliance: {
        enabled: true,
        riskAssessment: true,
        amlMonitoring: true,
        kycVerification: true
      }
    },
    performance: {
      lazyLoading: true,
      virtualScrolling: true,
      caching: true,
      cacheDuration: 300000,
      prefetch: true
    },
    security: {
      sessionTimeout: 3600000,
      mfaRequired: false,
      passwordPolicy: {
        minLength: 8,
        requireUppercase: true,
        requireLowercase: true,
        requireNumbers: true,
        requireSpecialChars: false
      }
    },
    integrations: {
      stripe: {
        enabled: false,
        testMode: true
      },
      sanctions: {
        enabled: false,
        provider: ''
      },
      pep: {
        enabled: false,
        provider: ''
      }
    }
  };
}
