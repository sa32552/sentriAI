const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Frontend Themes Management

/**
 * Create theme
 */
Parse.Cloud.define('createTheme', async (request) => {
  const user = request.user;
  const { 
    themeName, 
    themeType, 
    colors, 
    typography,
    spacing,
    breakpoints,
    components,
    description 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create themes');
  }

  if (!themeName || !themeType || !colors) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Theme name, type and colors are required');
  }

  try {
    // Validate theme type
    const validThemeTypes = ['light', 'dark', 'custom'];
    if (!validThemeTypes.includes(themeType)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid theme type');
    }

    // Create theme record
    const Theme = Parse.Object.extend('Theme');
    const theme = new Theme();

    theme.set('themeName', themeName);
    theme.set('themeType', themeType);
    theme.set('colors', colors);
    if (typography) {
      theme.set('typography', typography);
    }
    if (spacing) {
      theme.set('spacing', spacing);
    }
    if (breakpoints) {
      theme.set('breakpoints', breakpoints);
    }
    if (components) {
      theme.set('components', components);
    }
    if (description) {
      theme.set('description', description);
    }
    theme.set('version', '1.0');
    theme.set('isActive', false);
    theme.set('createdBy', user.id);
    theme.set('createdAt', new Date());

    await theme.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'THEME_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      themeId: theme.id,
      themeName,
      themeType
    });
    await auditLog.save(null, { useMasterKey: true });

    return theme.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get themes
 */
Parse.Cloud.define('getThemes', async (request) => {
  const user = request.user;
  const { themeType, isActive, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const Theme = Parse.Object.extend('Theme');
    const query = new Parse.Query(Theme);

    if (themeType) {
      query.equalTo('themeType', themeType);
    }

    if (isActive !== undefined) {
      query.equalTo('isActive', isActive);
    }

    query.descending('createdAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(t => t.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update theme
 */
Parse.Cloud.define('updateTheme', async (request) => {
  const user = request.user;
  const { themeId, themeName, colors, typography, spacing, breakpoints, components, isActive } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update themes');
  }

  if (!themeId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Theme ID is required');
  }

  try {
    const Theme = Parse.Object.extend('Theme');
    const query = new Parse.Query(Theme);
    const theme = await query.get(themeId, { useMasterKey: true });

    if (!theme) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Theme not found');
    }

    const oldValues = {
      themeName: theme.get('themeName'),
      colors: theme.get('colors'),
      typography: theme.get('typography'),
      spacing: theme.get('spacing'),
      breakpoints: theme.get('breakpoints'),
      components: theme.get('components'),
      isActive: theme.get('isActive')
    };

    // Update theme fields
    if (themeName) theme.set('themeName', themeName);
    if (colors) theme.set('colors', colors);
    if (typography) theme.set('typography', typography);
    if (spacing) theme.set('spacing', spacing);
    if (breakpoints) theme.set('breakpoints', breakpoints);
    if (components) theme.set('components', components);
    if (isActive !== undefined) theme.set('isActive', isActive);

    // Increment version
    const currentVersion = parseFloat(theme.get('version'));
    theme.set('version', (currentVersion + 0.1).toFixed(1));

    theme.set('updatedBy', user.id);
    theme.set('updatedAt', new Date());

    await theme.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'THEME_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      themeId,
      themeName: theme.get('themeName'),
      version: theme.get('version'),
      changes: {
        themeName: themeName !== oldValues.themeName,
        colors: colors !== oldValues.colors,
        typography: typography !== oldValues.typography,
        spacing: spacing !== oldValues.spacing,
        breakpoints: breakpoints !== oldValues.breakpoints,
        components: components !== oldValues.components,
        isActive: isActive !== oldValues.isActive
      }
    });
    await auditLog.save(null, { useMasterKey: true });

    return theme.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Activate theme
 */
Parse.Cloud.define('activateTheme', async (request) => {
  const user = request.user;
  const { themeId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to activate themes');
  }

  if (!themeId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Theme ID is required');
  }

  try {
    const Theme = Parse.Object.extend('Theme');
    const query = new Parse.Query(Theme);
    const theme = await query.get(themeId, { useMasterKey: true });

    if (!theme) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Theme not found');
    }

    // Deactivate all other themes
    const allThemesQuery = new Parse.Query(Theme);
    const allThemes = await allThemesQuery.find({ useMasterKey: true });

    for (const t of allThemes) {
      t.set('isActive', false);
      await t.save(null, { useMasterKey: true });
    }

    // Activate selected theme
    theme.set('isActive', true);
    theme.set('activatedAt', new Date());
    theme.set('activatedBy', user.id);
    await theme.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'THEME_ACTIVATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      themeId,
      themeName: theme.get('themeName'),
      themeType: theme.get('themeType')
    });
    await auditLog.save(null, { useMasterKey: true });

    return theme.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get active theme
 */
Parse.Cloud.define('getActiveTheme', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const Theme = Parse.Object.extend('Theme');
    const query = new Parse.Query(Theme);

    query.equalTo('isActive', true);
    query.limit(1);

    const theme = await query.first({ useMasterKey: true });

    if (!theme) {
      // Return default theme if no active theme
      return getDefaultTheme();
    }

    return theme.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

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
 * Export theme
 */
Parse.Cloud.define('exportTheme', async (request) => {
  const user = request.user;
  const { themeId, format } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to export themes');
  }

  if (!themeId || !format) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Theme ID and format are required');
  }

  try {
    const Theme = Parse.Object.extend('Theme');
    const query = new Parse.Query(Theme);
    const theme = await query.get(themeId, { useMasterKey: true });

    if (!theme) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Theme not found');
    }

    // Export theme in requested format
    const exportedTheme = await exportThemeData(theme, format);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'THEME_EXPORTED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      themeId,
      themeName: theme.get('themeName'),
      format
    });
    await auditLog.save(null, { useMasterKey: true });

    return exportedTheme;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Export theme data
 */
async function exportThemeData(theme, format) {
  const themeData = theme.toJSON();

  switch (format.toLowerCase()) {
    case 'json':
      return JSON.stringify(themeData, null, 2);
    case 'css':
      return themeToCSS(themeData);
    case 'scss':
      return themeToSCSS(themeData);
    default:
      throw new Error(`Unsupported format: ${format}`);
  }
}

/**
 * Convert theme to CSS
 */
function themeToCSS(theme) {
  const colors = theme.colors;
  let css = ':root {
';

  for (const [key, value] of Object.entries(colors)) {
    css += `  --color-${key}: ${value};
`;
  }

  css += '}
';
  return css;
}

/**
 * Convert theme to SCSS
 */
function themeToSCSS(theme) {
  const colors = theme.colors;
  let scss = '$colors: (
';

  for (const [key, value] of Object.entries(colors)) {
    scss += `  '${key}': ${value},
`;
  }

  scss += ');
';
  return scss;
}
