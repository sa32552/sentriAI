const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Technical Documentation

/**
 * Create technical documentation
 */
Parse.Cloud.define('createTechnicalDoc', async (request) => {
  const user = request.user;
  const { 
    title, 
    content, 
    docType, 
    category, 
    tags,
    relatedModules 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create technical documentation');
  }

  if (!title || !content || !docType) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Title, content and document type are required');
  }

  try {
    // Validate document type
    const validDocTypes = ['architecture', 'api', 'integration', 'deployment', 'configuration', 'troubleshooting'];
    if (!validDocTypes.includes(docType)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid document type');
    }

    // Create technical documentation record
    const TechnicalDoc = Parse.Object.extend('TechnicalDoc');
    const doc = new TechnicalDoc();

    doc.set('title', title);
    doc.set('content', content);
    doc.set('docType', docType);
    doc.set('category', category || 'general');
    if (tags) {
      doc.set('tags', tags);
    }
    if (relatedModules) {
      doc.set('relatedModules', relatedModules);
    }
    doc.set('version', '1.0');
    doc.set('status', 'published');
    doc.set('createdBy', user.id);
    doc.set('createdAt', new Date());

    await doc.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'TECHNICAL_DOC_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      docId: doc.id,
      title,
      docType,
      category
    });
    await auditLog.save(null, { useMasterKey: true });

    return doc.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get technical documentation
 */
Parse.Cloud.define('getTechnicalDocs', async (request) => {
  const user = request.user;
  const { docType, category, tags, search, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const TechnicalDoc = Parse.Object.extend('TechnicalDoc');
    const query = new Parse.Query(TechnicalDoc);

    if (docType) {
      query.equalTo('docType', docType);
    }

    if (category) {
      query.equalTo('category', category);
    }

    if (tags && tags.length > 0) {
      query.containedIn('tags', tags);
    }

    if (search) {
      query.matches('title', search, 'i');
    }

    query.equalTo('status', 'published');
    query.descending('createdAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(d => d.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update technical documentation
 */
Parse.Cloud.define('updateTechnicalDoc', async (request) => {
  const user = request.user;
  const { docId, title, content, category, tags, relatedModules } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update technical documentation');
  }

  if (!docId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Document ID is required');
  }

  try {
    const TechnicalDoc = Parse.Object.extend('TechnicalDoc');
    const query = new Parse.Query(TechnicalDoc);
    const doc = await query.get(docId, { useMasterKey: true });

    if (!doc) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Technical documentation not found');
    }

    const oldValues = {
      title: doc.get('title'),
      content: doc.get('content'),
      category: doc.get('category'),
      tags: doc.get('tags'),
      relatedModules: doc.get('relatedModules')
    };

    // Update document fields
    if (title) doc.set('title', title);
    if (content) doc.set('content', content);
    if (category) doc.set('category', category);
    if (tags) doc.set('tags', tags);
    if (relatedModules) doc.set('relatedModules', relatedModules);

    // Increment version
    const currentVersion = parseFloat(doc.get('version'));
    doc.set('version', (currentVersion + 0.1).toFixed(1));

    doc.set('updatedBy', user.id);
    doc.set('updatedAt', new Date());

    await doc.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'TECHNICAL_DOC_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      docId,
      title: doc.get('title'),
      version: doc.get('version'),
      changes: {
        title: title !== oldValues.title,
        content: content !== oldValues.content,
        category: category !== oldValues.category,
        tags: tags !== oldValues.tags,
        relatedModules: relatedModules !== oldValues.relatedModules
      }
    });
    await auditLog.save(null, { useMasterKey: true });

    return doc.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Delete technical documentation
 */
Parse.Cloud.define('deleteTechnicalDoc', async (request) => {
  const user = request.user;
  const { docId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to delete technical documentation');
  }

  if (!docId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Document ID is required');
  }

  try {
    const TechnicalDoc = Parse.Object.extend('TechnicalDoc');
    const query = new Parse.Query(TechnicalDoc);
    const doc = await query.get(docId, { useMasterKey: true });

    if (!doc) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Technical documentation not found');
    }

    await doc.destroy({ useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'TECHNICAL_DOC_DELETED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      docId,
      title: doc.get('title'),
      docType: doc.get('docType')
    });
    await auditLog.save(null, { useMasterKey: true });

    return { success: true };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Generate API documentation
 */
Parse.Cloud.define('generateAPIDocumentation', async (request) => {
  const user = request.user;
  const { moduleName, format } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to generate API documentation');
  }

  try {
    // Get API endpoints for module
    const apiEndpoints = await getModuleAPIEndpoints(moduleName);

    // Generate documentation in requested format
    const documentation = await generateDocumentation(apiEndpoints, format || 'markdown');

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'API_DOCUMENTATION_GENERATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      moduleName,
      format,
      endpointsCount: apiEndpoints.length
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      moduleName,
      format,
      documentation,
      generatedAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get module API endpoints
 */
async function getModuleAPIEndpoints(moduleName) {
  // In a real implementation, this would extract API endpoints
  // from the module's source code or documentation

  // For now, we'll return mock endpoints
  const mockEndpoints = [
    {
      path: `/${moduleName}/create`,
      method: 'POST',
      description: `Create new ${moduleName}`,
      parameters: [
        { name: 'title', type: 'string', required: true },
        { name: 'description', type: 'string', required: false }
      ],
      responses: {
        200: 'Success',
        400: 'Bad Request',
        401: 'Unauthorized',
        500: 'Internal Server Error'
      }
    },
    {
      path: `/${moduleName}/get`,
      method: 'GET',
      description: `Get ${moduleName} by ID`,
      parameters: [
        { name: 'id', type: 'string', required: true }
      ],
      responses: {
        200: 'Success',
        404: 'Not Found',
        500: 'Internal Server Error'
      }
    },
    {
      path: `/${moduleName}/update`,
      method: 'PUT',
      description: `Update ${moduleName}`,
      parameters: [
        { name: 'id', type: 'string', required: true },
        { name: 'title', type: 'string', required: false },
        { name: 'description', type: 'string', required: false }
      ],
      responses: {
        200: 'Success',
        400: 'Bad Request',
        401: 'Unauthorized',
        404: 'Not Found',
        500: 'Internal Server Error'
      }
    },
    {
      path: `/${moduleName}/delete`,
      method: 'DELETE',
      description: `Delete ${moduleName}`,
      parameters: [
        { name: 'id', type: 'string', required: true }
      ],
      responses: {
        200: 'Success',
        401: 'Unauthorized',
        404: 'Not Found',
        500: 'Internal Server Error'
      }
    }
  ];

  return mockEndpoints;
}

/**
 * Generate documentation
 */
async function generateDocumentation(endpoints, format) {
  switch (format) {
    case 'markdown':
      return generateMarkdownDocumentation(endpoints);
    case 'html':
      return generateHTMLDocumentation(endpoints);
    case 'json':
      return generateJSONDocumentation(endpoints);
    default:
      throw new Error(`Unsupported format: ${format}`);
  }
}

/**
 * Generate Markdown documentation
 */
function generateMarkdownDocumentation(endpoints) {
  let markdown = '# API Documentation

';

  for (const endpoint of endpoints) {
    markdown += `## ${endpoint.method} ${endpoint.path}

`;
    markdown += `${endpoint.description}

`;

    if (endpoint.parameters && endpoint.parameters.length > 0) {
      markdown += '### Parameters

';
      markdown += '| Name | Type | Required |
';
      markdown += '|------|------|----------|
';

      for (const param of endpoint.parameters) {
        markdown += `| ${param.name} | ${param.type} | ${param.required ? 'Yes' : 'No'} |
`;
      }
      markdown += '
';
    }

    if (endpoint.responses) {
      markdown += '### Responses

';
      markdown += '| Status | Description |
';
      markdown += '|--------|-------------|
';

      for (const [status, description] of Object.entries(endpoint.responses)) {
        markdown += `| ${status} | ${description} |
`;
      }
      markdown += '
';
    }
  }

  return markdown;
}

/**
 * Generate HTML documentation
 */
function generateHTMLDocumentation(endpoints) {
  let html = '<!DOCTYPE html>
<html>
<head>
';
  html += '<title>API Documentation</title>
';
  html += '<style>
';
  html += 'body { font-family: Arial, sans-serif; margin: 20px; }
';
  html += 'h1 { color: #333; }
';
  html += 'h2 { color: #555; margin-top: 30px; }
';
  html += 'table { border-collapse: collapse; width: 100%; margin: 20px 0; }
';
  html += 'th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
';
  html += 'th { background-color: #f2f2f2; }
';
  html += '</style>
</head>
<body>
';
  html += '<h1>API Documentation</h1>
';

  for (const endpoint of endpoints) {
    html += `<h2>${endpoint.method} ${endpoint.path}</h2>
`;
    html += `<p>${endpoint.description}</p>
`;

    if (endpoint.parameters && endpoint.parameters.length > 0) {
      html += '<h3>Parameters</h3>
';
      html += '<table>
';
      html += '<tr><th>Name</th><th>Type</th><th>Required</th></tr>
';

      for (const param of endpoint.parameters) {
        html += `<tr><td>${param.name}</td><td>${param.type}</td><td>${param.required ? 'Yes' : 'No'}</td></tr>
`;
      }
      html += '</table>
';
    }

    if (endpoint.responses) {
      html += '<h3>Responses</h3>
';
      html += '<table>
';
      html += '<tr><th>Status</th><th>Description</th></tr>
';

      for (const [status, description] of Object.entries(endpoint.responses)) {
        html += `<tr><td>${status}</td><td>${description}</td></tr>
`;
      }
      html += '</table>
';
    }
  }

  html += '</body>
</html>';
  return html;
}

/**
 * Generate JSON documentation
 */
function generateJSONDocumentation(endpoints) {
  return {
    version: '1.0',
    title: 'API Documentation',
    endpoints: endpoints
  };
}

/**
 * Get system architecture documentation
 */
Parse.Cloud.define('getArchitectureDoc', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view architecture documentation');
  }

  try {
    const architecture = {
      version: '1.0',
      timestamp: new Date(),
      components: [
        {
          name: 'Backend API',
          technology: 'Node.js with Parse Server',
          description: 'RESTful API server handling all business logic',
          modules: [
            'AML Detection',
            'KYC Verification',
            'Compliance',
            'Reporting',
            'Real-time Monitoring',
            'API Integration',
            'Case Management',
            'Predictive Analytics',
            'Rule Management',
            'Security',
            'Monitoring',
            'Backup',
            'Scalability',
            'System Security',
            'Sanctions Database',
            'PEP Database',
            'Identity Verification',
            'Country Risk Analysis',
            'Technical Documentation'
          ]
        },
        {
          name: 'Frontend Application',
          technology: 'Next.js with React',
          description: 'Web application providing user interface',
          features: [
            'Dashboard',
            'Transaction Monitoring',
            'Alert Management',
            'Case Investigation',
            'Reporting',
            'Configuration',
            'User Management'
          ]
        },
        {
          name: 'Database',
          technology: 'MongoDB',
          description: 'NoSQL database for data persistence',
          collections: [
            'Users',
            'Transactions',
            'Alerts',
            'Cases',
            'KYC Verifications',
            'Sanctions Checks',
            'PEP Checks',
            'AML Rules',
            'Audit Logs',
            'Technical Documents'
          ]
        },
        {
          name: 'External Integrations',
          technology: 'REST APIs',
          description: 'Integration with external services',
          services: [
            'Payment Gateways (Stripe, PayPal)',
            'Banking Systems (SWIFT, SEPA)',
            'Sanctions Databases (OFAC, EU, UN)',
            'PEP Databases (World Check, Dow Jones)',
            'Identity Verification Services (Onfido, Jumio)',
            'Country Risk Services (World Bank, IMF)'
          ]
        }
      ],
      dataFlow: [
        {
          from: 'Frontend Application',
          to: 'Backend API',
          protocol: 'HTTPS',
          authentication: 'JWT tokens'
        },
        {
          from: 'Backend API',
          to: 'Database',
          protocol: 'MongoDB Driver',
          authentication: 'Master Key'
        },
        {
          from: 'Backend API',
          to: 'External Integrations',
          protocol: 'HTTPS',
          authentication: 'API Keys'
        }
      ],
      security: {
        authentication: 'Multi-factor authentication',
        authorization: 'Role-based access control',
        encryption: 'AES-256 for data at rest, TLS 1.3 for data in transit',
        audit: 'Comprehensive audit logging'
      }
    };

    return architecture;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});
