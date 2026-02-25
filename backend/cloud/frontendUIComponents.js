const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Frontend UI Components Management

/**
 * Create UI component
 */
Parse.Cloud.define('createUIComponent', async (request) => {
  const user = request.user;
  const { 
    componentName, 
    componentType, 
    category,
    props,
    styles,
    dependencies,
    description 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create UI components');
  }

  if (!componentName || !componentType || !category) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Component name, type and category are required');
  }

  try {
    // Validate component type
    const validComponentTypes = ['button', 'input', 'card', 'modal', 'table', 'chart', 'form', 'dropdown', 'checkbox', 'radio', 'toggle', 'slider', 'progress', 'badge', 'alert', 'tabs', 'accordion', 'timeline', 'avatar', 'list', 'grid', 'sidebar', 'header', 'footer'];
    if (!validComponentTypes.includes(componentType)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid component type');
    }

    // Validate category
    const validCategories = ['common', 'forms', 'data_display', 'navigation', 'feedback', 'layout', 'charts', 'dashboard', 'transactions', 'alerts', 'cases', 'reports', 'settings'];
    if (!validCategories.includes(category)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid category');
    }

    // Create UI component record
    const UIComponent = Parse.Object.extend('UIComponent');
    const component = new UIComponent();

    component.set('componentName', componentName);
    component.set('componentType', componentType);
    component.set('category', category);
    if (props) {
      component.set('props', props);
    }
    if (styles) {
      component.set('styles', styles);
    }
    if (dependencies) {
      component.set('dependencies', dependencies);
    }
    if (description) {
      component.set('description', description);
    }
    component.set('version', '1.0');
    component.set('isActive', true);
    component.set('createdBy', user.id);
    component.set('createdAt', new Date());

    await component.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'UI_COMPONENT_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      componentId: component.id,
      componentName,
      componentType,
      category
    });
    await auditLog.save(null, { useMasterKey: true });

    return component.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get UI components
 */
Parse.Cloud.define('getUIComponents', async (request) => {
  const user = request.user;
  const { componentType, category, isActive, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const UIComponent = Parse.Object.extend('UIComponent');
    const query = new Parse.Query(UIComponent);

    if (componentType) {
      query.equalTo('componentType', componentType);
    }

    if (category) {
      query.equalTo('category', category);
    }

    if (isActive !== undefined) {
      query.equalTo('isActive', isActive);
    }

    query.descending('createdAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(c => c.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update UI component
 */
Parse.Cloud.define('updateUIComponent', async (request) => {
  const user = request.user;
  const { componentId, componentName, props, styles, dependencies, description, isActive } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update UI components');
  }

  if (!componentId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Component ID is required');
  }

  try {
    const UIComponent = Parse.Object.extend('UIComponent');
    const query = new Parse.Query(UIComponent);
    const component = await query.get(componentId, { useMasterKey: true });

    if (!component) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'UI component not found');
    }

    const oldValues = {
      componentName: component.get('componentName'),
      props: component.get('props'),
      styles: component.get('styles'),
      dependencies: component.get('dependencies'),
      description: component.get('description'),
      isActive: component.get('isActive')
    };

    // Update component fields
    if (componentName) component.set('componentName', componentName);
    if (props) component.set('props', props);
    if (styles) component.set('styles', styles);
    if (dependencies) component.set('dependencies', dependencies);
    if (description) component.set('description', description);
    if (isActive !== undefined) component.set('isActive', isActive);

    // Increment version
    const currentVersion = parseFloat(component.get('version'));
    component.set('version', (currentVersion + 0.1).toFixed(1));

    component.set('updatedBy', user.id);
    component.set('updatedAt', new Date());

    await component.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'UI_COMPONENT_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      componentId,
      componentName: component.get('componentName'),
      version: component.get('version'),
      changes: {
        componentName: componentName !== oldValues.componentName,
        props: props !== oldValues.props,
        styles: styles !== oldValues.styles,
        dependencies: dependencies !== oldValues.dependencies,
        description: description !== oldValues.description,
        isActive: isActive !== oldValues.isActive
      }
    });
    await auditLog.save(null, { useMasterKey: true });

    return component.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Delete UI component
 */
Parse.Cloud.define('deleteUIComponent', async (request) => {
  const user = request.user;
  const { componentId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to delete UI components');
  }

  if (!componentId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Component ID is required');
  }

  try {
    const UIComponent = Parse.Object.extend('UIComponent');
    const query = new Parse.Query(UIComponent);
    const component = await query.get(componentId, { useMasterKey: true });

    if (!component) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'UI component not found');
    }

    await component.destroy({ useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'UI_COMPONENT_DELETED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      componentId,
      componentName: component.get('componentName'),
      componentType: component.get('componentType'),
      category: component.get('category')
    });
    await auditLog.save(null, { useMasterKey: true });

    return { success: true };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get component presets
 */
Parse.Cloud.define('getComponentPresets', async (request) => {
  const user = request.user;
  const { componentType, category } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const presets = await generateComponentPresets(componentType, category);
    return presets;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Generate component presets
 */
async function generateComponentPresets(componentType, category) {
  const presets = [];

  // Generate presets based on component type and category
  switch (componentType) {
    case 'button':
      presets.push(...generateButtonPresets(category));
      break;
    case 'input':
      presets.push(...generateInputPresets(category));
      break;
    case 'card':
      presets.push(...generateCardPresets(category));
      break;
    case 'modal':
      presets.push(...generateModalPresets(category));
      break;
    case 'table':
      presets.push(...generateTablePresets(category));
      break;
    case 'chart':
      presets.push(...generateChartPresets(category));
      break;
    default:
      presets.push(...generateDefaultPresets(componentType, category));
  }

  return presets;
}

/**
 * Generate button presets
 */
function generateButtonPresets(category) {
  const presets = [];

  if (!category || category === 'common') {
    presets.push({
      id: 'button-primary',
      name: 'Primary Button',
      props: {
        variant: 'primary',
        size: 'medium'
      },
      styles: {
        backgroundColor: '#007bff',
        color: '#ffffff',
        padding: '0.5rem 1rem',
        borderRadius: '0.25rem'
      }
    });

    presets.push({
      id: 'button-secondary',
      name: 'Secondary Button',
      props: {
        variant: 'secondary',
        size: 'medium'
      },
      styles: {
        backgroundColor: '#6c757d',
        color: '#ffffff',
        padding: '0.5rem 1rem',
        borderRadius: '0.25rem'
      }
    });

    presets.push({
      id: 'button-outline',
      name: 'Outline Button',
      props: {
        variant: 'outline',
        size: 'medium'
      },
      styles: {
        backgroundColor: 'transparent',
        color: '#007bff',
        border: '1px solid #007bff',
        padding: '0.5rem 1rem',
        borderRadius: '0.25rem'
      }
    });
  }

  if (category === 'forms') {
    presets.push({
      id: 'button-submit',
      name: 'Submit Button',
      props: {
        type: 'submit',
        variant: 'primary',
        size: 'large'
      },
      styles: {
        backgroundColor: '#28a745',
        color: '#ffffff',
        padding: '0.75rem 1.5rem',
        borderRadius: '0.25rem',
        fontWeight: 'bold'
      }
    });

    presets.push({
      id: 'button-cancel',
      name: 'Cancel Button',
      props: {
        type: 'button',
        variant: 'secondary',
        size: 'large'
      },
      styles: {
        backgroundColor: '#6c757d',
        color: '#ffffff',
        padding: '0.75rem 1.5rem',
        borderRadius: '0.25rem'
      }
    });
  }

  return presets;
}

/**
 * Generate input presets
 */
function generateInputPresets(category) {
  const presets = [];

  presets.push({
    id: 'input-text',
    name: 'Text Input',
    props: {
      type: 'text',
      placeholder: 'Enter text...'
    },
    styles: {
      padding: '0.5rem',
      border: '1px solid #ced4da',
      borderRadius: '0.25rem'
    }
  });

  presets.push({
    id: 'input-email',
    name: 'Email Input',
    props: {
      type: 'email',
      placeholder: 'Enter email...'
    },
    styles: {
      padding: '0.5rem',
      border: '1px solid #ced4da',
      borderRadius: '0.25rem'
    }
  });

  presets.push({
    id: 'input-password',
    name: 'Password Input',
    props: {
      type: 'password',
      placeholder: 'Enter password...'
    },
    styles: {
      padding: '0.5rem',
      border: '1px solid #ced4da',
      borderRadius: '0.25rem'
    }
  });

  if (category === 'forms') {
    presets.push({
      id: 'input-number',
      name: 'Number Input',
      props: {
        type: 'number',
        placeholder: 'Enter number...'
      },
      styles: {
        padding: '0.5rem',
        border: '1px solid #ced4da',
        borderRadius: '0.25rem'
      }
    });

    presets.push({
      id: 'input-date',
      name: 'Date Input',
      props: {
        type: 'date'
      },
      styles: {
        padding: '0.5rem',
        border: '1px solid #ced4da',
        borderRadius: '0.25rem'
      }
    });
  }

  return presets;
}

/**
 * Generate card presets
 */
function generateCardPresets(category) {
  const presets = [];

  presets.push({
    id: 'card-basic',
    name: 'Basic Card',
    props: {
      shadow: 'sm',
      border: true
    },
    styles: {
      backgroundColor: '#ffffff',
      padding: '1.5rem',
      borderRadius: '0.5rem',
      boxShadow: '0 0.125rem 0.25rem rgba(0, 0, 0, 0.075)'
    }
  });

  presets.push({
    id: 'card-elevated',
    name: 'Elevated Card',
    props: {
      shadow: 'md',
      border: true
    },
    styles: {
      backgroundColor: '#ffffff',
      padding: '1.5rem',
      borderRadius: '0.5rem',
      boxShadow: '0 0.25rem 0.5rem rgba(0, 0, 0, 0.1)'
    }
  });

  if (category === 'dashboard') {
    presets.push({
      id: 'card-stat',
      name: 'Stat Card',
      props: {
        shadow: 'sm',
        border: false
      },
      styles: {
        backgroundColor: '#f8f9fa',
        padding: '1rem',
        borderRadius: '0.5rem',
        textAlign: 'center'
      }
    });

    presets.push({
      id: 'card-chart',
      name: 'Chart Card',
      props: {
        shadow: 'md',
        border: false
      },
      styles: {
        backgroundColor: '#ffffff',
        padding: '1.5rem',
        borderRadius: '0.5rem',
        boxShadow: '0 0.25rem 0.5rem rgba(0, 0, 0, 0.1)'
      }
    });
  }

  return presets;
}

/**
 * Generate modal presets
 */
function generateModalPresets(category) {
  const presets = [];

  presets.push({
    id: 'modal-small',
    name: 'Small Modal',
    props: {
      size: 'sm',
      centered: true,
      showCloseButton: true
    },
    styles: {
      maxWidth: '400px',
      maxHeight: '80vh'
    }
  });

  presets.push({
    id: 'modal-medium',
    name: 'Medium Modal',
    props: {
      size: 'md',
      centered: true,
      showCloseButton: true
    },
    styles: {
      maxWidth: '600px',
      maxHeight: '80vh'
    }
  });

  presets.push({
    id: 'modal-large',
    name: 'Large Modal',
    props: {
      size: 'lg',
      centered: true,
      showCloseButton: true
    },
    styles: {
      maxWidth: '800px',
      maxHeight: '80vh'
    }
  });

  if (category === 'forms') {
    presets.push({
      id: 'modal-form',
      name: 'Form Modal',
      props: {
        size: 'md',
        centered: true,
        showCloseButton: false
      },
      styles: {
        maxWidth: '600px',
        maxHeight: '80vh',
        padding: '2rem'
      }
    });
  }

  return presets;
}

/**
 * Generate table presets
 */
function generateTablePresets(category) {
  const presets = [];

  presets.push({
    id: 'table-basic',
    name: 'Basic Table',
    props: {
      striped: false,
      hoverable: true,
      responsive: true
    },
    styles: {
      borderCollapse: 'collapse',
      width: '100%',
      fontSize: '0.875rem'
    }
  });

  presets.push({
    id: 'table-striped',
    name: 'Striped Table',
    props: {
      striped: true,
      hoverable: true,
      responsive: true
    },
    styles: {
      borderCollapse: 'collapse',
      width: '100%',
      fontSize: '0.875rem'
    }
  });

  if (category === 'dashboard') {
    presets.push({
      id: 'table-compact',
      name: 'Compact Table',
      props: {
        striped: false,
        hoverable: false,
        responsive: true,
        compact: true
      },
      styles: {
        borderCollapse: 'collapse',
        width: '100%',
        fontSize: '0.75rem',
        padding: '0.5rem'
      }
    });
  }

  return presets;
}

/**
 * Generate chart presets
 */
function generateChartPresets(category) {
  const presets = [];

  presets.push({
    id: 'chart-line',
    name: 'Line Chart',
    props: {
      type: 'line',
      responsive: true,
      maintainAspectRatio: false
    },
    styles: {
      height: '300px',
      margin: '1rem 0'
    }
  });

  presets.push({
    id: 'chart-bar',
    name: 'Bar Chart',
    props: {
      type: 'bar',
      responsive: true,
      maintainAspectRatio: false
    },
    styles: {
      height: '300px',
      margin: '1rem 0'
    }
  });

  presets.push({
    id: 'chart-pie',
    name: 'Pie Chart',
    props: {
      type: 'pie',
      responsive: true,
      maintainAspectRatio: false
    },
    styles: {
      height: '300px',
      margin: '1rem 0'
    }
  });

  if (category === 'dashboard') {
    presets.push({
      id: 'chart-area',
      name: 'Area Chart',
      props: {
        type: 'area',
        responsive: true,
        maintainAspectRatio: false
      },
      styles: {
        height: '300px',
        margin: '1rem 0'
      }
    });

    presets.push({
      id: 'chart-doughnut',
      name: 'Doughnut Chart',
      props: {
        type: 'doughnut',
        responsive: true,
        maintainAspectRatio: false
      },
      styles: {
        height: '300px',
        margin: '1rem 0'
      }
    });
  }

  return presets;
}

/**
 * Generate default presets
 */
function generateDefaultPresets(componentType, category) {
  return [{
    id: `${componentType}-default`,
    name: 'Default Preset',
    props: {
      variant: 'default'
    },
    styles: {
      padding: '1rem',
      borderRadius: '0.25rem'
    }
  }];
}

/**
 * Get component usage statistics
 */
Parse.Cloud.define('getComponentUsageStats', async (request) => {
  const user = request.user;
  const { componentId, startDate, endDate } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view component usage statistics');
  }

  try {
    const AuditLog = Parse.Object.extend('AuditLog');
    const query = new Parse.Query(AuditLog);

    if (startDate) {
      query.greaterThanOrEqualTo('createdAt', new Date(startDate));
    }

    if (endDate) {
      query.lessThanOrEqualTo('createdAt', new Date(endDate));
    }

    query.matches('action', 'UI_COMPONENT');
    query.descending('createdAt');

    const logs = await query.find({ useMasterKey: true });

    // Calculate statistics
    const stats = {
      totalUsage: logs.length,
      byComponent: {},
      byCategory: {},
      byAction: {},
      timeDistribution: {}
    };

    for (const log of logs) {
      const details = log.get('details') || {};
      const component = details.componentName;
      const category = details.category;
      const action = log.get('action');
      const hour = new Date(log.get('createdAt')).getHours();

      stats.byComponent[component] = (stats.byComponent[component] || 0) + 1;
      stats.byCategory[category] = (stats.byCategory[category] || 0) + 1;
      stats.byAction[action] = (stats.byAction[action] || 0) + 1;
      stats.timeDistribution[hour] = (stats.timeDistribution[hour] || 0) + 1;
    }

    return {
      ...stats,
      generatedAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});
