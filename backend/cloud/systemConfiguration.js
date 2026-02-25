const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for System Configuration

/**
 * Get system configuration
 */
Parse.Cloud.define('getSystemConfig', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view system configuration');
  }

  try {
    const SystemConfig = Parse.Object.extend('SystemConfig');
    const query = new Parse.Query(SystemConfig);
    query.limit(1);
    const systemConfig = await query.first({ useMasterKey: true });

    if (!systemConfig) {
      // Create default system configuration
      const defaultConfig = await createDefaultSystemConfig(user);
      return defaultConfig;
    }

    return systemConfig.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Create default system configuration
 */
async function createDefaultSystemConfig(user) {
  const SystemConfig = Parse.Object.extend('SystemConfig');
  const systemConfig = new SystemConfig();

  systemConfig.set('general', {
    timezone: 'UTC',
    language: 'en',
    dateFormat: 'YYYY-MM-DD',
    timeFormat: 'HH:mm:ss'
  });

  systemConfig.set('security', {
    sessionTimeout: 3600,
    passwordPolicy: {
      minLength: 8,
      requireUppercase: true,
      requireLowercase: true,
      requireNumbers: true,
      requireSpecialChars: true
    },
    mfaRequired: false
  });

  systemConfig.set('aml', {
    riskThresholds: {
      low: 25,
      medium: 50,
      high: 75,
      critical: 90
    },
    autoBlockEnabled: false,
    autoBlockThreshold: 90
  });

  systemConfig.set('notifications', {
    emailEnabled: true,
    smsEnabled: false,
    pushEnabled: true,
    alertTypes: ['critical', 'high', 'medium', 'low']
  });

  systemConfig.set('reporting', {
    autoReportGeneration: true,
    reportFrequency: 'daily',
    reportFormats: ['pdf', 'excel']
  });

  systemConfig.set('integrations', {
    stripe: {
      enabled: false,
      webhookUrl: ''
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

  systemConfig.set('createdBy', user.id);
  systemConfig.set('createdAt', new Date());

  await systemConfig.save(null, { useMasterKey: true });

  // Create audit log
  const AuditLog = Parse.Object.extend('AuditLog');
  const auditLog = new AuditLog();
  auditLog.set('action', 'SYSTEM_CONFIG_CREATED');
  auditLog.set('userId', user.id);
  auditLog.set('userEmail', user.getEmail());
  auditLog.set('details', {
    configId: systemConfig.id
  });
  await auditLog.save(null, { useMasterKey: true });

  return systemConfig.toJSON();
}

/**
 * Update system configuration
 */
Parse.Cloud.define('updateSystemConfig', async (request) => {
  const user = request.user;
  const { general, security, aml, notifications, reporting, integrations } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update system configuration');
  }

  try {
    const SystemConfig = Parse.Object.extend('SystemConfig');
    const query = new Parse.Query(SystemConfig);
    query.limit(1);
    const systemConfig = await query.first({ useMasterKey: true });

    if (!systemConfig) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'System configuration not found');
    }

    const oldValues = {
      general: systemConfig.get('general'),
      security: systemConfig.get('security'),
      aml: systemConfig.get('aml'),
      notifications: systemConfig.get('notifications'),
      reporting: systemConfig.get('reporting'),
      integrations: systemConfig.get('integrations')
    };

    // Update configuration sections
    if (general) {
      systemConfig.set('general', { ...oldValues.general, ...general });
    }

    if (security) {
      systemConfig.set('security', { ...oldValues.security, ...security });
    }

    if (aml) {
      systemConfig.set('aml', { ...oldValues.aml, ...aml });
    }

    if (notifications) {
      systemConfig.set('notifications', { ...oldValues.notifications, ...notifications });
    }

    if (reporting) {
      systemConfig.set('reporting', { ...oldValues.reporting, ...reporting });
    }

    if (integrations) {
      systemConfig.set('integrations', { ...oldValues.integrations, ...integrations });
    }

    systemConfig.set('updatedBy', user.id);
    systemConfig.set('updatedAt', new Date());

    await systemConfig.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SYSTEM_CONFIG_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      configId: systemConfig.id,
      changes: {
        general: !!general,
        security: !!security,
        aml: !!aml,
        notifications: !!notifications,
        reporting: !!reporting,
        integrations: !!integrations
      }
    });
    await auditLog.save(null, { useMasterKey: true });

    return systemConfig.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get configuration section
 */
Parse.Cloud.define('getConfigSection', async (request) => {
  const user = request.user;
  const { section } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!section) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Section is required');
  }

  try {
    const SystemConfig = Parse.Object.extend('SystemConfig');
    const query = new Parse.Query(SystemConfig);
    query.limit(1);
    const systemConfig = await query.first({ useMasterKey: true });

    if (!systemConfig) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'System configuration not found');
    }

    const validSections = ['general', 'security', 'aml', 'notifications', 'reporting', 'integrations'];
    if (!validSections.includes(section)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid section');
    }

    return systemConfig.get(section);
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update configuration section
 */
Parse.Cloud.define('updateConfigSection', async (request) => {
  const user = request.user;
  const { section, config } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update system configuration');
  }

  if (!section || !config) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Section and configuration are required');
  }

  try {
    const SystemConfig = Parse.Object.extend('SystemConfig');
    const query = new Parse.Query(SystemConfig);
    query.limit(1);
    const systemConfig = await query.first({ useMasterKey: true });

    if (!systemConfig) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'System configuration not found');
    }

    const validSections = ['general', 'security', 'aml', 'notifications', 'reporting', 'integrations'];
    if (!validSections.includes(section)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid section');
    }

    const oldConfig = systemConfig.get(section);

    // Update configuration section
    systemConfig.set(section, { ...oldConfig, ...config });
    systemConfig.set('updatedBy', user.id);
    systemConfig.set('updatedAt', new Date());

    await systemConfig.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'CONFIG_SECTION_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      section,
      oldConfig,
      newConfig: systemConfig.get(section)
    });
    await auditLog.save(null, { useMasterKey: true });

    return systemConfig.get(section);
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Reset system configuration
 */
Parse.Cloud.define('resetSystemConfig', async (request) => {
  const user = request.user;
  const { section } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to reset system configuration');
  }

  try {
    const SystemConfig = Parse.Object.extend('SystemConfig');
    const query = new Parse.Query(SystemConfig);
    query.limit(1);
    const systemConfig = await query.first({ useMasterKey: true });

    if (!systemConfig) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'System configuration not found');
    }

    if (section) {
      const validSections = ['general', 'security', 'aml', 'notifications', 'reporting', 'integrations'];
      if (!validSections.includes(section)) {
        throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid section');
      }

      // Reset specific section
      const defaultConfig = await createDefaultSystemConfig(user);
      systemConfig.set(section, defaultConfig[section]);
    } else {
      // Reset entire configuration
      const defaultConfig = await createDefaultSystemConfig(user);
      systemConfig.set('general', defaultConfig.general);
      systemConfig.set('security', defaultConfig.security);
      systemConfig.set('aml', defaultConfig.aml);
      systemConfig.set('notifications', defaultConfig.notifications);
      systemConfig.set('reporting', defaultConfig.reporting);
      systemConfig.set('integrations', defaultConfig.integrations);
    }

    systemConfig.set('updatedBy', user.id);
    systemConfig.set('updatedAt', new Date());

    await systemConfig.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SYSTEM_CONFIG_RESET');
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
 * Export system configuration
 */
Parse.Cloud.define('exportSystemConfig', async (request) => {
  const user = request.user;
  const { format } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to export system configuration');
  }

  try {
    const SystemConfig = Parse.Object.extend('SystemConfig');
    const query = new Parse.Query(SystemConfig);
    query.limit(1);
    const systemConfig = await query.first({ useMasterKey: true });

    if (!systemConfig) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'System configuration not found');
    }

    const configData = systemConfig.toJSON();

    // Export configuration in requested format
    let exportedData;
    switch (format) {
      case 'json':
        exportedData = JSON.stringify(configData, null, 2);
        break;
      case 'yaml':
        exportedData = convertToYAML(configData);
        break;
      default:
        exportedData = JSON.stringify(configData, null, 2);
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SYSTEM_CONFIG_EXPORTED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      format
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      format,
      data: exportedData,
      exportedAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Convert to YAML
 */
function convertToYAML(obj, indent = 0) {
  const spaces = '  '.repeat(indent);
  let yaml = '';

  for (const key in obj) {
    const value = obj[key];
    if (typeof value === 'object' && value !== null) {
      yaml += `${spaces}${key}:
`;
      yaml += convertToYAML(value, indent + 1);
    } else {
      yaml += `${spaces}${key}: ${value}
`;
    }
  }

  return yaml;
}

/**
 * Import system configuration
 */
Parse.Cloud.define('importSystemConfig', async (request) => {
  const user = request.user;
  const { configData, format } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to import system configuration');
  }

  if (!configData) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Configuration data is required');
  }

  try {
    let parsedConfig;

    // Parse configuration based on format
    switch (format) {
      case 'json':
        parsedConfig = JSON.parse(configData);
        break;
      case 'yaml':
        parsedConfig = parseYAML(configData);
        break;
      default:
        parsedConfig = JSON.parse(configData);
    }

    // Validate configuration structure
    const validationResult = validateConfigStructure(parsedConfig);
    if (!validationResult.valid) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, validationResult.message);
    }

    // Get or create system configuration
    const SystemConfig = Parse.Object.extend('SystemConfig');
    const query = new Parse.Query(SystemConfig);
    query.limit(1);
    const systemConfig = await query.first({ useMasterKey: true });

    if (systemConfig) {
      // Update existing configuration
      systemConfig.set('general', parsedConfig.general);
      systemConfig.set('security', parsedConfig.security);
      systemConfig.set('aml', parsedConfig.aml);
      systemConfig.set('notifications', parsedConfig.notifications);
      systemConfig.set('reporting', parsedConfig.reporting);
      systemConfig.set('integrations', parsedConfig.integrations);
      systemConfig.set('updatedBy', user.id);
      systemConfig.set('updatedAt', new Date());
      await systemConfig.save(null, { useMasterKey: true });
    } else {
      // Create new configuration
      const newConfig = new SystemConfig();
      newConfig.set('general', parsedConfig.general);
      newConfig.set('security', parsedConfig.security);
      newConfig.set('aml', parsedConfig.aml);
      newConfig.set('notifications', parsedConfig.notifications);
      newConfig.set('reporting', parsedConfig.reporting);
      newConfig.set('integrations', parsedConfig.integrations);
      newConfig.set('createdBy', user.id);
      newConfig.set('createdAt', new Date());
      await newConfig.save(null, { useMasterKey: true });
    }

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'SYSTEM_CONFIG_IMPORTED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      format,
      sections: Object.keys(parsedConfig)
    });
    await auditLog.save(null, { useMasterKey: true });

    return { success: true };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Validate configuration structure
 */
function validateConfigStructure(config) {
  const requiredSections = ['general', 'security', 'aml', 'notifications', 'reporting', 'integrations'];

  for (const section of requiredSections) {
    if (!config[section]) {
      return {
        valid: false,
        message: `Missing required section: ${section}`
      };
    }
  }

  return {
    valid: true,
    message: 'Configuration structure is valid'
  };
}

/**
 * Parse YAML
 */
function parseYAML(yamlString) {
  // Simple YAML parser - in production, use a proper YAML library
  const lines = yamlString.split('
');
  const result = {};
  let currentSection = null;

  for (const line of lines) {
    const trimmedLine = line.trim();

    if (!trimmedLine || trimmedLine.startsWith('#')) {
      continue;
    }

    if (trimmedLine.endsWith(':')) {
      currentSection = trimmedLine.slice(0, -1);
      result[currentSection] = {};
    } else if (currentSection && trimmedLine.includes(':')) {
      const [key, value] = trimmedLine.split(':').map(s => s.trim());
      result[currentSection][key] = value;
    }
  }

  return result;
}

/**
 * Check if user has specific role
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
