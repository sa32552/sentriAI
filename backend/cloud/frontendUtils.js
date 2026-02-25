const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Frontend Utilities

/**
 * Get frontend utility data
 */
Parse.Cloud.define('getFrontendUtils', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const utilsData = {
      timestamp: new Date(),
      version: await getFrontendVersion(),
      config: await getFrontendConfig(),
      theme: await getActiveTheme(),
      features: await getAvailableFeatures(),
      permissions: await getUserPermissions(user),
      routes: await getAvailableRoutes(user),
      components: await getAvailableComponents(user)
    };

    return utilsData;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get frontend version
 */
async function getFrontendVersion() {
  try {
    const FrontendVersion = Parse.Object.extend('FrontendVersion');
    const query = new Parse.Query(FrontendVersion);
    query.descending('createdAt');
    query.limit(1);

    const version = await query.first({ useMasterKey: true });

    if (!version) {
      return {
        version: '1.0.0',
        buildNumber: '1',
        releaseDate: new Date().toISOString(),
        isLatest: true
      };
    }

    return version.toJSON();
  } catch (error) {
    return {
      version: '1.0.0',
      buildNumber: '1',
      releaseDate: new Date().toISOString(),
      isLatest: true
    };
  }
}

/**
 * Get frontend config
 */
async function getFrontendConfig() {
  try {
    const FrontendConfig = Parse.Object.extend('FrontendConfig');
    const query = new Parse.Query(FrontendConfig);
    query.limit(1);

    const config = await query.first({ useMasterKey: true });

    if (!config) {
      return getDefaultFrontendConfig();
    }

    return config.toJSON();
  } catch (error) {
    return getDefaultFrontendConfig();
  }
}

/**
 * Get default frontend config
 */
function getDefaultFrontendConfig() {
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
    },
    performance: {
      lazyLoading: true,
      virtualScrolling: true,
      caching: true,
      cacheDuration: 300000, // 5 minutes
      prefetch: true
    },
    security: {
      sessionTimeout: 3600000, // 1 hour
      mfaRequired: false,
      passwordPolicy: {
        minLength: 8,
        requireUppercase: true,
        requireLowercase: true,
        requireNumbers: true,
        requireSpecialChars: false
      }
    }
  };
}

/**
 * Get active theme
 */
async function getActiveTheme() {
  try {
    const Theme = Parse.Object.extend('Theme');
    const query = new Parse.Query(Theme);
    query.equalTo('isActive', true);
    query.limit(1);

    const theme = await query.first({ useMasterKey: true });

    if (!theme) {
      return getDefaultTheme();
    }

    return theme.toJSON();
  } catch (error) {
    return getDefaultTheme();
  }
}

/**
 * Get default theme
 */
function getDefaultTheme() {
  return {
    themeName: 'Default Light Theme',
    themeType: 'light',
    colors: {
      primary: '#007bff',
      secondary: '#6c757d',
      success: '#28a745',
      danger: '#dc3545',
      warning: '#ffc107',
      info: '#17a2b8',
      light: '#f8f9fa',
      dark: '#343a40'
    },
    typography: {
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      fontSize: {
        xs: '0.75rem',
        sm: '0.875rem',
        base: '1rem',
        lg: '1.125rem',
        xl: '1.25rem',
        '2xl': '1.5rem'
      }
    },
    spacing: {
      xs: '0.25rem',
      sm: '0.5rem',
      md: '1rem',
      lg: '1.5rem',
      xl: '2rem',
      '2xl': '3rem'
    },
    breakpoints: {
      xs: '0',
      sm: '576px',
      md: '768px',
      lg: '992px',
      xl: '1200px',
      '2xl': '1400px'
    },
    version: '1.0',
    isActive: true,
    isDefault: true
  };
}

/**
 * Get available features
 */
async function getAvailableFeatures() {
  try {
    const FeatureFlag = Parse.Object.extend('FeatureFlag');
    const query = new Parse.Query(FeatureFlag);
    query.equalTo('isActive', true);
    query.descending('createdAt');

    const flags = await query.find({ useMasterKey: true });
    return flags.map(f => ({
      name: f.get('name'),
      description: f.get('description'),
      enabled: f.get('enabled'),
      rolloutPercentage: f.get('rolloutPercentage')
    }));
  } catch (error) {
    return [];
  }
}

/**
 * Get user permissions
 */
async function getUserPermissions(user) {
  try {
    const permissions = [];

    // Get user roles
    const userRoles = await getUserRoles(user);

    // Get role-based permissions
    for (const role of userRoles) {
      const rolePermissions = await getRolePermissions(role);
      permissions.push(...rolePermissions);
    }

    // Get user-specific permissions
    const userSpecificPermissions = await getUserSpecificPermissions(user);
    permissions.push(...userSpecificPermissions);

    // Remove duplicates
    return [...new Set(permissions)];
  } catch (error) {
    return [];
  }
}

/**
 * Get user roles
 */
async function getUserRoles(user) {
  try {
    const Role = Parse.Object.extend('Role');
    const query = new Parse.Query(Role);
    const usersRelation = query.relation('users');
    usersRelation.equalTo('objectId', user.id);

    const roles = await usersRelation.query().find({ useMasterKey: true });
    return roles.map(r => r.get('name'));
  } catch (error) {
    return [];
  }
}

/**
 * Get role permissions
 */
async function getRolePermissions(roleName) {
  try {
    const Role = Parse.Object.extend('Role');
    const query = new Parse.Query(Role);
    query.equalTo('name', roleName);

    const role = await query.first({ useMasterKey: true });

    if (!role) {
      return [];
    }

    const permissions = role.get('permissions') || [];
    return permissions;
  } catch (error) {
    return [];
  }
}

/**
 * Get user-specific permissions
 */
async function getUserSpecificPermissions(user) {
  try {
    const UserPermission = Parse.Object.extend('UserPermission');
    const query = new Parse.Query(UserPermission);
    query.equalTo('userId', user.id);

    const userPermissions = await query.find({ useMasterKey: true });

    const permissions = [];
    for (const userPermission of userPermissions) {
      const Permission = Parse.Object.extend('Permission');
      const permissionQuery = new Parse.Query(Permission);
      const permission = await permissionQuery.get(userPermission.get('permissionId'), { useMasterKey: true });

      if (permission && permission.get('isActive')) {
        permissions.push(permission.get('name'));
      }
    }

    return permissions;
  } catch (error) {
    return [];
  }
}

/**
 * Get available routes
 */
async function getAvailableRoutes(user) {
  try {
    const routes = [];

    // Get user permissions
    const permissions = await getUserPermissions(user);

    // Define routes and their required permissions
    const routePermissions = [
      {
        path: '/dashboard',
        requiredPermissions: ['dashboard.view']
      },
      {
        path: '/transactions',
        requiredPermissions: ['transactions.view']
      },
      {
        path: '/transactions/:id',
        requiredPermissions: ['transactions.view']
      },
      {
        path: '/alerts',
        requiredPermissions: ['alerts.view']
      },
      {
        path: '/alerts/:id',
        requiredPermissions: ['alerts.view']
      },
      {
        path: '/cases',
        requiredPermissions: ['cases.view']
      },
      {
        path: '/cases/:id',
        requiredPermissions: ['cases.view']
      },
      {
        path: '/reports',
        requiredPermissions: ['reports.view']
      },
      {
        path: '/compliance',
        requiredPermissions: ['compliance.view']
      },
      {
        path: '/settings',
        requiredPermissions: ['settings.view']
      },
      {
        path: '/users',
        requiredPermissions: ['users.view']
      },
      {
        path: '/admin',
        requiredPermissions: ['admin.access']
      }
    ];

    // Filter routes based on permissions
    for (const route of routePermissions) {
      const hasPermission = route.requiredPermissions.some(p => permissions.includes(p));
      if (hasPermission) {
        routes.push({
          path: route.path,
          requiredPermissions: route.requiredPermissions
        });
      }
    }

    return routes;
  } catch (error) {
    return [];
  }
}

/**
 * Get available components
 */
async function getAvailableComponents(user) {
  try {
    const FrontendComponent = Parse.Object.extend('FrontendComponent');
    const query = new Parse.Query(FrontendComponent);
    query.equalTo('isActive', true);
    query.descending('createdAt');

    const components = await query.find({ useMasterKey: true });
    return components.map(c => ({
      id: c.id,
      componentName: c.get('componentName'),
      componentType: c.get('componentType'),
      category: c.get('category'),
      version: c.get('version')
    }));
  } catch (error) {
    return [];
  }
}

/**
 * Format currency
 */
Parse.Cloud.define('formatCurrency', async (request) => {
  const user = request.user;
  const { amount, currency, locale } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!amount || !currency) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Amount and currency are required');
  }

  try {
    const formatted = new Intl.NumberFormat(locale || user.get('locale') || 'en-US', {
      style: 'currency',
      currency: currency
    }).format(amount);

    return {
      amount,
      currency,
      formatted,
      locale: locale || user.get('locale') || 'en-US'
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Format date
 */
Parse.Cloud.define('formatDate', async (request) => {
  const user = request.user;
  const { date, format, locale } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!date) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Date is required');
  }

  try {
    const dateObj = new Date(date);
    const formatOptions = {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    };

    if (format) {
      switch (format) {
        case 'short':
          formatOptions.year = '2-digit';
          formatOptions.month = 'numeric';
          formatOptions.day = 'numeric';
          break;
        case 'long':
          formatOptions.year = 'numeric';
          formatOptions.month = 'long';
          formatOptions.day = 'numeric';
          formatOptions.weekday: 'long';
          break;
        case 'time':
          formatOptions.hour = '2-digit';
          formatOptions.minute = '2-digit';
          formatOptions.second = '2-digit';
          break;
      }
    }

    const formatted = new Intl.DateTimeFormat(locale || user.get('locale') || 'en-US', formatOptions).format(dateObj);

    return {
      date,
      format,
      formatted,
      locale: locale || user.get('locale') || 'en-US'
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Format number
 */
Parse.Cloud.define('formatNumber', async (request) => {
  const user = request.user;
  const { number, format, locale } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!number) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Number is required');
  }

  try {
    const formatOptions = {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    };

    if (format) {
      switch (format) {
        case 'currency':
          formatOptions.style = 'currency';
          formatOptions.currency = 'USD';
          break;
        case 'percent':
          formatOptions.style = 'percent';
          formatOptions.minimumFractionDigits = 0;
          formatOptions.maximumFractionDigits = 2;
          break;
        case 'decimal':
          formatOptions.style = 'decimal';
          formatOptions.minimumFractionDigits = 2;
          formatOptions.maximumFractionDigits = 4;
          break;
      }
    }

    const formatted = new Intl.NumberFormat(locale || user.get('locale') || 'en-US', formatOptions).format(number);

    return {
      number,
      format,
      formatted,
      locale: locale || user.get('locale') || 'en-US'
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get localization data
 */
Parse.Cloud.define('getLocalizationData', async (request) => {
  const user = request.user;
  const { locale } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const localizationData = {
      locale: locale || user.get('locale') || 'en-US',
      translations: await getTranslations(locale || user.get('locale') || 'en-US'),
      formats: await getNumberFormats(locale || user.get('locale') || 'en-US'),
      dateFormats: await getDateFormats(locale || user.get('locale') || 'en-US'),
      currencyFormats: await getCurrencyFormats(locale || user.get('locale') || 'en-US')
    };

    return localizationData;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get translations
 */
async function getTranslations(locale) {
  try {
    const Translation = Parse.Object.extend('Translation');
    const query = new Parse.Query(Translation);
    query.equalTo('locale', locale);
    query.equalTo('isActive', true);

    const translations = await query.find({ useMasterKey: true });

    const translationMap = {};
    for (const translation of translations) {
      translationMap[translation.get('key')] = translation.get('value');
    }

    return translationMap;
  } catch (error) {
    return {};
  }
}

/**
 * Get number formats
 */
async function getNumberFormats(locale) {
  try {
    return {
      decimal: {
        thousandsSeparator: ',',
        decimalSeparator: '.',
        groupingSize: 3
      },
      currency: {
        symbol: '$',
        symbolPosition: 'before',
        decimalSeparator: '.',
        thousandsSeparator: ',',
        groupingSize: 3
      },
      percent: {
        symbol: '%',
        symbolPosition: 'after',
        decimalSeparator: '.',
        groupingSize: 3
      }
    };
  } catch (error) {
    return {};
  }
}

/**
 * Get date formats
 */
async function getDateFormats(locale) {
  try {
    return {
      short: {
        date: 'MM/DD/YYYY',
        time: 'HH:mm',
        datetime: 'MM/DD/YYYY HH:mm'
      },
      long: {
        date: 'MMMM DD, YYYY',
        time: 'HH:mm:ss',
        datetime: 'MMMM DD, YYYY HH:mm:ss'
      },
      relative: {
        seconds: 'just now',
        minutes: 'X minutes ago',
        hours: 'X hours ago',
        days: 'X days ago',
        months: 'X months ago',
        years: 'X years ago'
      }
    };
  } catch (error) {
    return {};
  }
}

/**
 * Get currency formats
 */
async function getCurrencyFormats(locale) {
  try {
    return {
      symbol: '$',
      symbolPosition: 'before',
      decimalSeparator: '.',
      thousandsSeparator: ',',
      groupingSize: 3,
      precision: 2
    };
  } catch (error) {
    return {};
  }
}
