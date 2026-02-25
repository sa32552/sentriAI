const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Frontend Components Management

/**
 * Create frontend component
 */
Parse.Cloud.define('createFrontendComponent', async (request) => {
  const user = request.user;
  const { 
    componentName, 
    componentType, 
    category,
    description,
    props,
    state,
    dependencies 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create frontend components');
  }

  if (!componentName || !componentType || !category) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Component name, type and category are required');
  }

  try {
    // Validate component type
    const validComponentTypes = ['ui_component', 'page', 'layout', 'widget', 'modal', 'form', 'table', 'chart'];
    if (!validComponentTypes.includes(componentType)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid component type');
    }

    // Validate category
    const validCategories = ['dashboard', 'transactions', 'alerts', 'cases', 'reports', 'settings', 'users', 'compliance'];
    if (!validCategories.includes(category)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid category');
    }

    // Create component record
    const FrontendComponent = Parse.Object.extend('FrontendComponent');
    const component = new FrontendComponent();

    component.set('componentName', componentName);
    component.set('componentType', componentType);
    component.set('category', category);
    if (description) {
      component.set('description', description);
    }
    if (props) {
      component.set('props', props);
    }
    if (state) {
      component.set('state', state);
    }
    if (dependencies) {
      component.set('dependencies', dependencies);
    }
    component.set('version', '1.0');
    component.set('isActive', true);
    component.set('createdBy', user.id);
    component.set('createdAt', new Date());

    await component.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'FRONTEND_COMPONENT_CREATED');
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
 * Get frontend components
 */
Parse.Cloud.define('getFrontendComponents', async (request) => {
  const user = request.user;
  const { componentType, category, isActive, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const FrontendComponent = Parse.Object.extend('FrontendComponent');
    const query = new Parse.Query(FrontendComponent);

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
 * Update frontend component
 */
Parse.Cloud.define('updateFrontendComponent', async (request) => {
  const user = request.user;
  const { componentId, componentName, description, props, state, dependencies, isActive } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update frontend components');
  }

  if (!componentId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Component ID is required');
  }

  try {
    const FrontendComponent = Parse.Object.extend('FrontendComponent');
    const query = new Parse.Query(FrontendComponent);
    const component = await query.get(componentId, { useMasterKey: true });

    if (!component) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Frontend component not found');
    }

    const oldValues = {
      componentName: component.get('componentName'),
      description: component.get('description'),
      props: component.get('props'),
      state: component.get('state'),
      dependencies: component.get('dependencies'),
      isActive: component.get('isActive')
    };

    // Update component fields
    if (componentName) component.set('componentName', componentName);
    if (description !== undefined) component.set('description', description);
    if (props) component.set('props', props);
    if (state) component.set('state', state);
    if (dependencies) component.set('dependencies', dependencies);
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
    auditLog.set('action', 'FRONTEND_COMPONENT_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      componentId,
      componentName: component.get('componentName'),
      version: component.get('version'),
      changes: {
        componentName: componentName !== oldValues.componentName,
        description: description !== oldValues.description,
        props: props !== oldValues.props,
        state: state !== oldValues.state,
        dependencies: dependencies !== oldValues.dependencies,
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
 * Delete frontend component
 */
Parse.Cloud.define('deleteFrontendComponent', async (request) => {
  const user = request.user;
  const { componentId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to delete frontend components');
  }

  if (!componentId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Component ID is required');
  }

  try {
    const FrontendComponent = Parse.Object.extend('FrontendComponent');
    const query = new Parse.Query(FrontendComponent);
    const component = await query.get(componentId, { useMasterKey: true });

    if (!component) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Frontend component not found');
    }

    await component.destroy({ useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'FRONTEND_COMPONENT_DELETED');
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
 * Get component dependencies
 */
Parse.Cloud.define('getComponentDependencies', async (request) => {
  const user = request.user;
  const { componentId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!componentId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Component ID is required');
  }

  try {
    const FrontendComponent = Parse.Object.extend('FrontendComponent');
    const query = new Parse.Query(FrontendComponent);
    const component = await query.get(componentId, { useMasterKey: true });

    if (!component) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Frontend component not found');
    }

    const dependencies = component.get('dependencies') || [];
    const dependencyDetails = [];

    for (const depId of dependencies) {
      const depQuery = new Parse.Query(FrontendComponent);
      const depComponent = await depQuery.get(depId, { useMasterKey: true });

      if (depComponent) {
        dependencyDetails.push({
          id: depComponent.id,
          componentName: depComponent.get('componentName'),
          componentType: depComponent.get('componentType'),
          category: depComponent.get('category'),
          version: depComponent.get('version')
        });
      }
    }

    return {
      componentId,
      componentName: component.get('componentName'),
      dependencies: dependencyDetails
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Create component bundle
 */
Parse.Cloud.define('createComponentBundle', async (request) => {
  const user = request.user;
  const { 
    bundleName, 
    description, 
    componentIds,
    version 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create component bundles');
  }

  if (!bundleName || !componentIds || componentIds.length === 0) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Bundle name and component IDs are required');
  }

  try {
    // Create component bundle record
    const ComponentBundle = Parse.Object.extend('ComponentBundle');
    const bundle = new ComponentBundle();

    bundle.set('bundleName', bundleName);
    if (description) {
      bundle.set('description', description);
    }
    bundle.set('componentIds', componentIds);
    bundle.set('version', version || '1.0');
    bundle.set('createdBy', user.id);
    bundle.set('createdAt', new Date());

    await bundle.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'COMPONENT_BUNDLE_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      bundleId: bundle.id,
      bundleName,
      componentCount: componentIds.length,
      version
    });
    await auditLog.save(null, { useMasterKey: true });

    return bundle.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});
