const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Frontend Utilities

/**
 * Get frontend version
 */
Parse.Cloud.define('getFrontendVersion', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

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
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get feature flags
 */
Parse.Cloud.define('getFeatureFlags', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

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
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get user preferences
 */
Parse.Cloud.define('getUserPreferences', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const preferences = user.get('frontendPreferences') || {
      theme: 'light',
      language: 'en',
      timezone: 'UTC',
      dateFormat: 'YYYY-MM-DD',
      timeFormat: 'HH:mm',
      density: 'comfortable',
      notifications: {
        email: true,
        push: true,
        inApp: true
      }
    };

    return preferences;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update user preferences
 */
Parse.Cloud.define('updateUserPreferences', async (request) => {
  const user = request.user;
  const { 
    theme, 
    language, 
    timezone, 
    dateFormat, 
    timeFormat,
    density,
    notifications 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const currentPreferences = user.get('frontendPreferences') || {};

    // Update preferences
    if (theme) currentPreferences.theme = theme;
    if (language) currentPreferences.language = language;
    if (timezone) currentPreferences.timezone = timezone;
    if (dateFormat) currentPreferences.dateFormat = dateFormat;
    if (timeFormat) currentPreferences.timeFormat = timeFormat;
    if (density) currentPreferences.density = density;
    if (notifications) {
      currentPreferences.notifications = { ...currentPreferences.notifications, ...notifications };
    }

    user.set('frontendPreferences', currentPreferences);
    await user.save(null, { useMasterKey: true });

    return currentPreferences;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get user dashboard layout
 */
Parse.Cloud.define('getUserDashboardLayout', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const DashboardLayout = Parse.Object.extend('DashboardLayout');
    const query = new Parse.Query(DashboardLayout);
    query.equalTo('userId', user.id);
    query.descending('createdAt');
    query.limit(1);

    const layout = await query.first({ useMasterKey: true });

    if (!layout) {
      // Return default layout
      return getDefaultDashboardLayout();
    }

    return layout.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get default dashboard layout
 */
function getDefaultDashboardLayout() {
  return {
    widgets: [
      {
        id: 'transaction-chart',
        type: 'chart',
        title: 'Recent Transactions',
        position: { x: 0, y: 0, w: 6, h: 4 },
        config: {
          chartType: 'line',
          dataKey: 'transactions',
          timeRange: '7d'
        }
      },
      {
        id: 'alert-summary',
        type: 'card',
        title: 'Alert Summary',
        position: { x: 6, y: 0, w: 6, h: 2 },
        config: {
          showCritical: true,
          showHigh: true,
          showMedium: true,
          showLow: false
        }
      },
      {
        id: 'case-status',
        type: 'card',
        title: 'Case Status',
        position: { x: 6, y: 2, w: 6, h: 2 },
        config: {
          showOpen: true,
          showInProgress: true,
          showClosed: true
        }
      },
      {
        id: 'risk-metrics',
        type: 'card',
        title: 'Risk Metrics',
        position: { x: 0, y: 4, w: 4, h: 4 },
        config: {
          showOverallRisk: true,
          showHighRiskTransactions: true,
          showComplianceScore: true
        }
      },
      {
        id: 'kyc-status',
        type: 'card',
        title: 'KYC Status',
        position: { x: 4, y: 4, w: 4, h: 4 },
        config: {
          showPending: true,
          showApproved: true,
          showRejected: true
        }
      },
      {
        id: 'recent-activity',
        type: 'list',
        title: 'Recent Activity',
        position: { x: 8, y: 4, w: 4, h: 4 },
        config: {
          maxItems: 10,
          showType: 'all'
        }
      }
    ],
    layout: 'grid',
    columns: 12,
    rows: 8
  };
}

/**
 * Update user dashboard layout
 */
Parse.Cloud.define('updateUserDashboardLayout', async (request) => {
  const user = request.user;
  const { widgets, layout, columns, rows } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!widgets || widgets.length === 0) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Widgets are required');
  }

  try {
    const DashboardLayout = Parse.Object.extend('DashboardLayout');
    const query = new Parse.Query(DashboardLayout);
    query.equalTo('userId', user.id);
    query.limit(1);

    const existingLayout = await query.first({ useMasterKey: true });

    if (existingLayout) {
      // Update existing layout
      existingLayout.set('widgets', widgets);
      if (layout) existingLayout.set('layout', layout);
      if (columns) existingLayout.set('columns', columns);
      if (rows) existingLayout.set('rows', rows);
      existingLayout.set('updatedAt', new Date());
      await existingLayout.save(null, { useMasterKey: true });

      return existingLayout.toJSON();
    } else {
      // Create new layout
      const newLayout = new DashboardLayout();
      newLayout.set('userId', user.id);
      newLayout.set('widgets', widgets);
      if (layout) newLayout.set('layout', layout);
      if (columns) newLayout.set('columns', columns);
      if (rows) newLayout.set('rows', rows);
      newLayout.set('createdAt', new Date());
      await newLayout.save(null, { useMasterKey: true });

      return newLayout.toJSON();
    }
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Reset user dashboard layout
 */
Parse.Cloud.define('resetUserDashboardLayout', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const DashboardLayout = Parse.Object.extend('DashboardLayout');
    const query = new Parse.Query(DashboardLayout);
    query.equalTo('userId', user.id);
    query.limit(1);

    const existingLayout = await query.first({ useMasterKey: true });

    if (existingLayout) {
      await existingLayout.destroy({ useMasterKey: true });
    }

    return getDefaultDashboardLayout();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get user shortcuts
 */
Parse.Cloud.define('getUserShortcuts', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const shortcuts = user.get('shortcuts') || getDefaultShortcuts();
    return shortcuts;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get default shortcuts
 */
function getDefaultShortcuts() {
  return [
    {
      id: 'new-transaction',
      name: 'New Transaction',
      action: 'create',
      icon: 'plus',
      route: '/transactions/new'
    },
    {
      id: 'new-alert',
      name: 'New Alert',
      action: 'create',
      icon: 'alert',
      route: '/alerts/new'
    },
    {
      id: 'new-case',
      name: 'New Case',
      action: 'create',
      icon: 'folder',
      route: '/cases/new'
    },
    {
      id: 'view-reports',
      name: 'View Reports',
      action: 'view',
      icon: 'chart',
      route: '/reports'
    },
    {
      id: 'search-transactions',
      name: 'Search Transactions',
      action: 'search',
      icon: 'search',
      route: '/transactions/search'
    }
  ];
}

/**
 * Update user shortcuts
 */
Parse.Cloud.define('updateUserShortcuts', async (request) => {
  const user = request.user;
  const { shortcuts } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!shortcuts || shortcuts.length === 0) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Shortcuts are required');
  }

  try {
    user.set('shortcuts', shortcuts);
    await user.save(null, { useMasterKey: true });

    return shortcuts;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Reset user shortcuts
 */
Parse.Cloud.define('resetUserShortcuts', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    user.set('shortcuts', getDefaultShortcuts());
    await user.save(null, { useMasterKey: true });

    return getDefaultShortcuts();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get user navigation history
 */
Parse.Cloud.define('getUserNavigationHistory', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const NavigationHistory = Parse.Object.extend('NavigationHistory');
    const query = new Parse.Query(NavigationHistory);
    query.equalTo('userId', user.id);
    query.descending('createdAt');
    query.limit(50);

    const history = await query.find({ useMasterKey: true });
    return history.map(h => h.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Add navigation history entry
 */
Parse.Cloud.define('addNavigationHistory', async (request) => {
  const user = request.user;
  const { route, title, metadata } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!route) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Route is required');
  }

  try {
    const NavigationHistory = Parse.Object.extend('NavigationHistory');
    const entry = new NavigationHistory();

    entry.set('userId', user.id);
    entry.set('route', route);
    entry.set('title', title || route);
    if (metadata) {
      entry.set('metadata', metadata);
    }
    entry.set('createdAt', new Date());

    await entry.save(null, { useMasterKey: true });

    return entry.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Clear navigation history
 */
Parse.Cloud.define('clearNavigationHistory', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const NavigationHistory = Parse.Object.extend('NavigationHistory');
    const query = new Parse.Query(NavigationHistory);
    query.equalTo('userId', user.id);

    const history = await query.find({ useMasterKey: true });

    for (const entry of history) {
      await entry.destroy({ useMasterKey: true });
    }

    return { success: true, clearedCount: history.length };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});
