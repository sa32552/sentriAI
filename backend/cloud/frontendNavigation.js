const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Frontend Navigation

/**
 * Get navigation structure
 */
Parse.Cloud.define('getNavigationStructure', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const navigation = {
      timestamp: new Date(),
      structure: await getNavigationStructureData(user)
    };

    return navigation;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get navigation structure data
 */
async function getNavigationStructureData(user) {
  try {
    const structure = {
      main: await getMainMenu(user),
      sidebar: await getSidebarMenu(user),
      footer: await getFooterMenu(user),
      breadcrumbs: await getBreadcrumbs(user)
    };

    return structure;
  } catch (error) {
    return {
      error: `Failed to get navigation structure: ${error.message}`
    };
  }
}

/**
 * Get main menu
 */
async function getMainMenu(user) {
  try {
    const menu = [
      {
        id: 'dashboard',
        label: 'Tableau de bord',
        icon: 'dashboard',
        route: '/dashboard',
        order: 1,
        permissions: ['dashboard.view']
      },
      {
        id: 'transactions',
        label: 'Transactions',
        icon: 'transactions',
        route: '/transactions',
        order: 2,
        permissions: ['transactions.view']
      },
      {
        id: 'alerts',
        label: 'Alertes',
        icon: 'alerts',
        route: '/alerts',
        order: 3,
        permissions: ['alerts.view']
      },
      {
        id: 'cases',
        label: 'Cas',
        icon: 'cases',
        route: '/cases',
        order: 4,
        permissions: ['cases.view']
      },
      {
        id: 'reports',
        label: 'Rapports',
        icon: 'reports',
        route: '/reports',
        order: 5,
        permissions: ['reports.view']
      },
      {
        id: 'compliance',
        label: 'Conformité',
        icon: 'compliance',
        route: '/compliance',
        order: 6,
        permissions: ['compliance.view']
      },
      {
        id: 'settings',
        label: 'Paramètres',
        icon: 'settings',
        route: '/settings',
        order: 7,
        permissions: ['settings.view']
      },
      {
        id: 'users',
        label: 'Utilisateurs',
        icon: 'users',
        route: '/users',
        order: 8,
        permissions: ['users.view']
      }
    ];

    // Filter menu items based on user permissions
    const userPermissions = await getUserPermissions(user);
    const filteredMenu = menu.filter(item => 
      item.permissions.some(p => userPermissions.includes(p))
    );

    return filteredMenu;
  } catch (error) {
    return {
      error: `Failed to get main menu: ${error.message}`
    };
  }
}

/**
 * Get sidebar menu
 */
async function getSidebarMenu(user) {
  try {
    const menu = [
      {
        id: 'dashboard',
        label: 'Vue d\'ensemble',
        icon: 'dashboard',
        route: '/dashboard',
        order: 1,
        section: 'overview'
      },
      {
        id: 'quick-actions',
        label: 'Actions rapides',
        icon: 'lightning',
        route: '/quick-actions',
        order: 2,
        section: 'actions'
      },
      {
        id: 'recent-transactions',
        label: 'Transactions récentes',
        icon: 'transactions',
        route: '/transactions/recent',
        order: 3,
        section: 'transactions'
      },
      {
        id: 'recent-alerts',
        label: 'Alertes récentes',
        icon: 'alerts',
        route: '/alerts/recent',
        order: 4,
        section: 'alerts'
      },
      {
        id: 'my-cases',
        label: 'Mes cas',
        icon: 'cases',
        route: '/cases/my',
        order: 5,
        section: 'cases'
      },
      {
        id: 'reports',
        label: 'Rapports',
        icon: 'reports',
        route: '/reports',
        order: 6,
        section: 'reports'
      },
      {
        id: 'notifications',
        label: 'Notifications',
        icon: 'notifications',
        route: '/notifications',
        order: 7,
        section: 'notifications'
      },
      {
        id: 'settings',
        label: 'Paramètres',
        icon: 'settings',
        route: '/settings',
        order: 8,
        section: 'settings'
      }
    ];

    return menu;
  } catch (error) {
    return {
      error: `Failed to get sidebar menu: ${error.message}`
    };
  }
}

/**
 * Get footer menu
 */
async function getFooterMenu(user) {
  try {
    const menu = [
      {
        id: 'help',
        label: 'Aide',
        icon: 'help',
        route: '/help',
        order: 1
      },
      {
        id: 'privacy',
        label: 'Confidentialité',
        icon: 'shield',
        route: '/privacy',
        order: 2
      },
      {
        id: 'terms',
        label: 'Conditions d\'utilisation',
        icon: 'file-text',
        route: '/terms',
        order: 3
      },
      {
        id: 'contact',
        label: 'Contact',
        icon: 'mail',
        route: '/contact',
        order: 4
      },
      {
        id: 'language',
        label: 'Langue',
        icon: 'globe',
        route: '/language',
        order: 5
      },
      {
        id: 'theme',
        label: 'Thème',
        icon: 'palette',
        route: '/theme',
        order: 6
      }
    ];

    return menu;
  } catch (error) {
    return {
      error: `Failed to get footer menu: ${error.message}`
    };
  }
}

/**
 * Get breadcrumbs
 */
async function getBreadcrumbs(user) {
  try {
    const breadcrumbs = [];

    // Add home breadcrumb
    breadcrumbs.push({
      id: 'home',
      label: 'Accueil',
      route: '/dashboard',
      icon: 'home'
    });

    return breadcrumbs;
  } catch (error) {
    return {
      error: `Failed to get breadcrumbs: ${error.message}`
    };
  }
}

/**
 * Get user navigation preferences
 */
Parse.Cloud.define('getNavigationPreferences', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const preferences = user.get('navigationPreferences') || {
      sidebarCollapsed: false,
      sidebarWidth: 250,
      breadcrumbsEnabled: true,
      quickActionsEnabled: true
    };

    return preferences;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update navigation preferences
 */
Parse.Cloud.define('updateNavigationPreferences', async (request) => {
  const user = request.user;
  const { 
    sidebarCollapsed, 
    sidebarWidth, 
    breadcrumbsEnabled, 
    quickActionsEnabled 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const currentPreferences = user.get('navigationPreferences') || {};

    // Update preferences
    if (sidebarCollapsed !== undefined) {
      currentPreferences.sidebarCollapsed = sidebarCollapsed;
    }
    if (sidebarWidth !== undefined) {
      currentPreferences.sidebarWidth = sidebarWidth;
    }
    if (breadcrumbsEnabled !== undefined) {
      currentPreferences.breadcrumbsEnabled = breadcrumbsEnabled;
    }
    if (quickActionsEnabled !== undefined) {
      currentPreferences.quickActionsEnabled = quickActionsEnabled;
    }

    user.set('navigationPreferences', currentPreferences);
    await user.save(null, { useMasterKey: true });

    return currentPreferences;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get quick actions
 */
Parse.Cloud.define('getQuickActions', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const actions = [
      {
        id: 'new-transaction',
        label: 'Nouvelle transaction',
        icon: 'plus',
        route: '/transactions/new',
        order: 1
      },
      {
        id: 'new-alert',
        label: 'Nouvelle alerte',
        icon: 'alert',
        route: '/alerts/new',
        order: 2
      },
      {
        id: 'new-case',
        label: 'Nouveau cas',
        icon: 'folder',
        route: '/cases/new',
        order: 3
      },
      {
        id: 'new-report',
        label: 'Nouveau rapport',
        icon: 'file-text',
        route: '/reports/new',
        order: 4
      },
      {
        id: 'export-data',
        label: 'Exporter les données',
        icon: 'download',
        route: '/export',
        order: 5
      },
      {
        id: 'refresh-data',
        label: 'Actualiser les données',
        icon: 'refresh',
        route: '/refresh',
        order: 6
      }
    ];

    // Filter actions based on user permissions
    const userPermissions = await getUserPermissions(user);
    const filteredActions = actions.filter(action => 
      checkActionPermission(action, userPermissions)
    );

    return filteredActions;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Check action permission
 */
async function checkActionPermission(action, userPermissions) {
  const actionPermissions = {
    'new-transaction': ['transactions.create'],
    'new-alert': ['alerts.create'],
    'new-case': ['cases.create'],
    'new-report': ['reports.create'],
    'export-data': ['transactions.export'],
    'refresh-data': ['dashboard.view']
  };

  const requiredPermissions = actionPermissions[action.id] || [];
  return requiredPermissions.some(p => userPermissions.includes(p));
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
    const usersRelation = new Parse.Query(Role).relation('users');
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

    return role.get('permissions') || [];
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

    const permissions = await query.find({ useMasterKey: true });

    return permissions.map(p => p.get('name'));
  } catch (error) {
    return [];
  }
}
