const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Frontend Tables Management

/**
 * Get table configuration
 */
Parse.Cloud.define('getTableConfiguration', async (request) => {
  const user = request.user;
  const { tableId, pageSize, columns, sortable, filterable } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const TableConfiguration = Parse.Object.extend('TableConfiguration');
    const query = new Parse.Query(TableConfiguration);

    if (tableId) {
      query.equalTo('objectId', tableId);
    } else {
      query.equalTo('userId', user.id);
      query.equalTo('isActive', true);
      query.limit(1);
    }

    const tableConfig = await query.first({ useMasterKey: true });

    if (!tableConfig) {
      // Return default table configuration
      return getDefaultTableConfiguration();
    }

    const config = tableConfig.toJSON();
    config.columns = config.columns || getDefaultColumns(tableConfig.get('tableType'));
    config.pageSize = pageSize || config.pageSize || 25;
    config.sortable = sortable !== undefined ? sortable : config.sortable;
    config.filterable = filterable !== undefined ? filterable : config.filterable;

    return config;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get default table configuration
 */
function getDefaultTableConfiguration() {
  return {
    tableType: 'transactions',
    tableId: 'default',
    tableName: 'Transactions',
    pageSize: 25,
    sortable: true,
    filterable: true,
    columns: getDefaultColumns('transactions'),
    isActive: true
  };
}

/**
 * Get default columns for table type
 */
function getDefaultColumns(tableType) {
  switch (tableType) {
    case 'transactions':
      return [
        {
          id: 'id',
          label: 'ID',
          type: 'text',
          sortable: true,
          filterable: true,
          visible: false,
          width: 80
        },
        {
          id: 'date',
          label: 'Date',
          type: 'date',
          sortable: true,
          filterable: true,
          visible: true,
          width: 120
        },
        {
          id: 'amount',
          label: 'Montant',
          type: 'number',
          sortable: true,
          filterable: true,
          visible: true,
          width: 100,
          format: 'currency'
        },
        {
          id: 'currency',
          label: 'Devise',
          type: 'text',
          sortable: true,
          filterable: true,
          visible: true,
          width: 80
        },
        {
          id: 'status',
          label: 'Statut',
          type: 'select',
          sortable: true,
          filterable: true,
          visible: true,
          width: 100,
          options: [
            { value: 'pending', label: 'En attente' },
            { value: 'completed', label: 'Complété' },
            { value: 'failed', label: 'Échoué' },
            { value: 'blocked', label: 'Bloqué' }
          ]
        },
        {
          id: 'riskScore',
          label: 'Score de risque',
          type: 'number',
          sortable: true,
          filterable: true,
          visible: true,
          width: 120,
          format: 'score'
        },
        {
          id: 'category',
          label: 'Catégorie',
          type: 'select',
          sortable: true,
          filterable: true,
          visible: true,
          width: 100,
          options: [
            { value: 'transfer', label: 'Virement' },
            { value: 'payment', label: 'Paiement' },
            { value: 'deposit', label: 'Dépôt' },
            { value: 'withdrawal', label: 'Retrait' }
          ]
        },
        {
          id: 'description',
          label: 'Description',
          type: 'text',
          sortable: false,
          filterable: true,
          visible: false,
          width: 200
        },
        {
          id: 'actions',
          label: 'Actions',
          type: 'actions',
          sortable: false,
          filterable: false,
          visible: true,
          width: 150
        }
      ];
    case 'alerts':
      return [
        {
          id: 'id',
          label: 'ID',
          type: 'text',
          sortable: true,
          filterable: true,
          visible: false,
          width: 80
        },
        {
          id: 'createdAt',
          label: 'Date de création',
          type: 'date',
          sortable: true,
          filterable: true,
          visible: true,
          width: 120
        },
        {
          id: 'type',
          label: 'Type',
          type: 'select',
          sortable: true,
          filterable: true,
          visible: true,
          width: 100,
          options: [
            { value: 'aml', label: 'AML' },
            { value: 'security', label: 'Sécurité' },
            { value: 'compliance', label: 'Conformité' },
            { value: 'system', label: 'Système' }
          ]
        },
        {
          id: 'severity',
          label: 'Gravité',
          type: 'select',
          sortable: true,
          filterable: true,
          visible: true,
          width: 100,
          options: [
            { value: 'low', label: 'Faible' },
            { value: 'medium', label: 'Moyenne' },
            { value: 'high', label: 'Élevée' },
            { value: 'critical', label: 'Critique' }
          ]
        },
        {
          id: 'title',
          label: 'Titre',
          type: 'text',
          sortable: true,
          filterable: true,
          visible: true,
          width: 200
        },
        {
          id: 'description',
          label: 'Description',
          type: 'text',
          sortable: false,
          filterable: true,
          visible: true,
          width: 250
        },
        {
          id: 'isResolved',
          label: 'Résolu',
          type: 'boolean',
          sortable: true,
          filterable: true,
          visible: true,
          width: 100,
          format: 'boolean'
        },
        {
          id: 'assignedTo',
          label: 'Assigné à',
          type: 'text',
          sortable: true,
          filterable: true,
          visible: true,
          width: 150
        },
        {
          id: 'actions',
          label: 'Actions',
          type: 'actions',
          sortable: false,
          filterable: false,
          visible: true,
          width: 150
        }
      ];
    case 'cases':
      return [
        {
          id: 'id',
          label: 'ID',
          type: 'text',
          sortable: true,
          filterable: true,
          visible: false,
          width: 80
        },
        {
          id: 'createdAt',
          label: 'Date de création',
          type: 'date',
          sortable: true,
          filterable: true,
          visible: true,
          width: 120
        },
        {
          id: 'title',
          label: 'Titre',
          type: 'text',
          sortable: true,
          filterable: true,
          visible: true,
          width: 200
        },
        {
          id: 'caseType',
          label: 'Type de cas',
          type: 'select',
          sortable: true,
          filterable: true,
          visible: true,
          width: 100,
          options: [
            { value: 'aml', label: 'AML' },
            { value: 'kyc', label: 'KYC' },
            { value: 'sanctions', label: 'Sanctions' },
            { value: 'pep', label: 'PEP' },
            { value: 'compliance', label: 'Conformité' },
            { value: 'investigation', label: 'Enquête' },
            { value: 'other', label: 'Autre' }
          ]
        },
        {
          id: 'priority',
          label: 'Priorité',
          type: 'select',
          sortable: true,
          filterable: true,
          visible: true,
          width: 100,
          options: [
            { value: 'low', label: 'Faible' },
            { value: 'medium', label: 'Moyenne' },
            { value: 'high', label: 'Élevée' },
            { value: 'critical', label: 'Critique' }
          ]
        },
        {
          id: 'status',
          label: 'Statut',
          type: 'select',
          sortable: true,
          filterable: true,
          visible: true,
          width: 100,
          options: [
            { value: 'open', label: 'Ouvert' },
            { value: 'in_progress', label: 'En cours' },
            { value: 'closed', label: 'Fermé' },
            { value: 'on_hold', label: 'En attente' }
          ]
        },
        {
          id: 'assignedTo',
          label: 'Assigné à',
          type: 'text',
          sortable: true,
          filterable: true,
          visible: true,
          width: 150
        },
        {
          id: 'description',
          label: 'Description',
          type: 'text',
          sortable: false,
          filterable: true,
          visible: true,
          width: 250
        },
        {
          id: 'actions',
          label: 'Actions',
          type: 'actions',
          sortable: false,
          filterable: false,
          visible: true,
          width: 150
        }
      ];
    case 'reports':
      return [
        {
          id: 'id',
          label: 'ID',
          type: 'text',
          sortable: true,
          filterable: true,
          visible: false,
          width: 80
        },
        {
          id: 'reportName',
          label: 'Nom du rapport',
          type: 'text',
          sortable: true,
          filterable: true,
          visible: true,
          width: 200
        },
        {
          id: 'reportType',
          label: 'Type de rapport',
          type: 'select',
          sortable: true,
          filterable: true,
          visible: true,
          width: 150,
          options: [
            { value: 'aml', label: 'AML' },
            { value: 'kyc', label: 'KYC' },
            { value: 'sanctions', label: 'Sanctions' },
            { value: 'pep', label: 'PEP' },
            { value: 'compliance', label: 'Conformité' },
            { value: 'audit', label: 'Audit' },
            { value: 'risk_assessment', label: 'Évaluation de risque' }
          ]
        },
        {
          id: 'createdAt',
          label: 'Date de création',
          type: 'date',
          sortable: true,
          filterable: true,
          visible: true,
          width: 120
        },
        {
          id: 'createdBy',
          label: 'Créé par',
          type: 'text',
          sortable: true,
          filterable: true,
          visible: true,
          width: 150
        },
        {
          id: 'status',
          label: 'Statut',
          type: 'select',
          sortable: true,
          filterable: true,
          visible: true,
          width: 100,
          options: [
            { value: 'pending', label: 'En attente' },
            { value: 'generating', label: 'En cours de génération' },
            { value: 'completed', label: 'Complété' },
            { value: 'failed', label: 'Échoué' }
          ]
        },
        {
          id: 'actions',
          label: 'Actions',
          type: 'actions',
          sortable: false,
          filterable: false,
          visible: true,
          width: 150
        }
      ];
    case 'users':
      return [
        {
          id: 'id',
          label: 'ID',
          type: 'text',
          sortable: true,
          filterable: true,
          visible: false,
          width: 80
        },
        {
          id: 'firstName',
          label: 'Prénom',
          type: 'text',
          sortable: true,
          filterable: true,
          visible: true,
          width: 120
        },
        {
          id: 'lastName',
          label: 'Nom',
          type: 'text',
          sortable: true,
          filterable: true,
          visible: true,
          width: 120
        },
        {
          id: 'email',
          label: 'Email',
          type: 'email',
          sortable: true,
          filterable: true,
          visible: true,
          width: 180
        },
        {
          id: 'role',
          label: 'Rôle',
          type: 'select',
          sortable: true,
          filterable: true,
          visible: true,
          width: 100,
          options: [
            { value: 'admin', label: 'Administrateur' },
            { value: 'analyst', label: 'Analyste' },
            { value: 'compliance_officer', label: 'Officier de conformité' },
            { value: 'investigator', label: 'Enquêteur' },
            { value: 'viewer', label: 'Lecteur' }
          ]
        },
        {
          id: 'department',
          label: 'Département',
          type: 'text',
          sortable: true,
          filterable: true,
          visible: true,
          width: 150
        },
        {
          id: 'status',
          label: 'Statut',
          type: 'select',
          sortable: true,
          filterable: true,
          visible: true,
          width: 100,
          options: [
            { value: 'active', label: 'Actif' },
            { value: 'inactive', label: 'Inactif' },
            { value: 'suspended', label: 'Suspendu' }
          ]
        },
        {
          id: 'createdAt',
          label: 'Date de création',
          type: 'date',
          sortable: true,
          filterable: true,
          visible: true,
          width: 120
        },
        {
          id: 'lastLoginAt',
          label: 'Dernière connexion',
          type: 'date',
          sortable: true,
          filterable: true,
          visible: true,
          width: 120
        },
        {
          id: 'actions',
          label: 'Actions',
          type: 'actions',
          sortable: false,
          filterable: false,
          visible: true,
          width: 150
        }
      ];
    default:
      return [
        {
          id: 'id',
          label: 'ID',
          type: 'text',
          sortable: true,
          filterable: true,
          visible: false,
          width: 80
        },
        {
          id: 'createdAt',
          label: 'Date de création',
          type: 'date',
          sortable: true,
          filterable: true,
          visible: true,
          width: 120
        },
        {
          id: 'updatedAt',
          label: 'Date de mise à jour',
          type: 'date',
          sortable: true,
          filterable: true,
          visible: true,
          width: 120
        }
      ];
  }
}

/**
 * Update table configuration
 */
Parse.Cloud.define('updateTableConfiguration', async (request) => {
  const user = request.user;
  const { tableId, pageSize, columns, sortable, filterable } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update table configurations');
  }

  if (!tableId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Table ID is required');
  }

  try {
    const TableConfiguration = Parse.Object.extend('TableConfiguration');
    const query = new Parse.Query(TableConfiguration);
    const tableConfig = await query.get(tableId, { useMasterKey: true });

    if (!tableConfig) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Table configuration not found');
    }

    const oldValues = {
      pageSize: tableConfig.get('pageSize'),
      sortable: tableConfig.get('sortable'),
      filterable: tableConfig.get('filterable'),
      columns: tableConfig.get('columns')
    };

    // Update table configuration
    if (pageSize) tableConfig.set('pageSize', pageSize);
    if (sortable !== undefined) tableConfig.set('sortable', sortable);
    if (filterable !== undefined) tableConfig.set('filterable', filterable);
    if (columns) tableConfig.set('columns', columns);

    tableConfig.set('updatedBy', user.id);
    tableConfig.set('updatedAt', new Date());

    await tableConfig.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'TABLE_CONFIGURATION_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      tableId,
      tableType: tableConfig.get('tableType'),
      changes: {
        pageSize: pageSize !== oldValues.pageSize,
        sortable: sortable !== oldValues.sortable,
        filterable: filterable !== oldValues.filterable,
        columns: columns !== oldValues.columns
      }
    });
    await auditLog.save(null, { useMasterKey: true });

    return tableConfig.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Save table configuration
 */
Parse.Cloud.define('saveTableConfiguration', async (request) => {
  const user = request.user;
  const { tableType, tableName, columns, pageSize, sortable, filterable } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to save table configurations');
  }

  if (!tableType || !tableName || !columns) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Table type, table name and columns are required');
  }

  try {
    // Create table configuration
    const TableConfiguration = Parse.Object.extend('TableConfiguration');
    const tableConfig = new TableConfiguration();

    tableConfig.set('tableType', tableType);
    tableConfig.set('tableName', tableName);
    tableConfig.set('columns', columns);
    tableConfig.set('pageSize', pageSize || 25);
    tableConfig.set('sortable', sortable !== undefined ? sortable : true);
    tableConfig.set('filterable', filterable !== undefined ? filterable : true);
    tableConfig.set('isActive', true);
    tableConfig.set('createdBy', user.id);
    tableConfig.set('createdAt', new Date());

    await tableConfig.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'TABLE_CONFIGURATION_SAVED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      configId: tableConfig.id,
      tableType,
      tableName,
      columnsCount: columns.length
    });
    await auditLog.save(null, { useMasterKey: true });

    return tableConfig.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Delete table configuration
 */
Parse.Cloud.define('deleteTableConfiguration', async (request) => {
  const user = request.user;
  const { tableId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to delete table configurations');
  }

  if (!tableId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Table ID is required');
  }

  try {
    const TableConfiguration = Parse.Object.extend('TableConfiguration');
    const query = new Parse.Query(TableConfiguration);
    const tableConfig = await query.get(tableId, { useMasterKey: true });

    if (!tableConfig) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Table configuration not found');
    }

    await tableConfig.destroy({ useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'TABLE_CONFIGURATION_DELETED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      tableId,
      tableType: tableConfig.get('tableType'),
      tableName: tableConfig.get('tableName')
    });
    await auditLog.save(null, { useMasterKey: true });

    return { success: true };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get table data
 */
Parse.Cloud.define('getTableData', async (request) => {
  const user = request.user;
  const { tableType, filters, pagination } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const tableConfig = await getTableConfiguration(tableType);
    const columns = tableConfig.columns;
    const pageSize = tableConfig.pageSize || 25;
    const { page = 1, limit = pageSize } = pagination || {};

    // Get data based on table type
    let data = [];
    let totalCount = 0;

    switch (tableType) {
      case 'transactions':
        const transactionData = await getTransactionTableData(filters, page, limit);
        data = transactionData.data;
        totalCount = transactionData.totalCount;
        break;
      case 'alerts':
        const alertData = await getAlertTableData(filters, page, limit);
        data = alertData.data;
        totalCount = alertData.totalCount;
        break;
      case 'cases':
        const caseData = await getCaseTableData(filters, page, limit);
        data = caseData.data;
        totalCount = caseData.totalCount;
        break;
      case 'reports':
        const reportData = await getReportTableData(filters, page, limit);
        data = reportData.data;
        totalCount = reportData.totalCount;
        break;
      case 'users':
        const userData = await getUserTableData(filters, page, limit);
        data = userData.data;
        totalCount = userData.totalCount;
        break;
      default:
        throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid table type');
    }

    return {
      tableType,
      columns,
      data,
      pagination: {
        page,
        pageSize: limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit)
      }
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get transaction table data
 */
async function getTransactionTableData(filters, page, limit) {
  try {
    const Transaction = Parse.Object.extend('Transaction');
    const query = new Parse.Query(Transaction);

    // Apply filters
    if (filters) {
      if (filters.startDate) {
        query.greaterThanOrEqualTo('createdAt', new Date(filters.startDate));
      }
      if (filters.endDate) {
        query.lessThanOrEqualTo('createdAt', new Date(filters.endDate));
      }
      if (filters.status) {
        query.equalTo('status', filters.status);
      }
      if (filters.currency) {
        query.equalTo('currency', filters.currency);
      }
      if (filters.category) {
        query.equalTo('category', filters.category);
      }
      if (filters.minAmount) {
        query.greaterThanOrEqualTo('amount', filters.minAmount);
      }
      if (filters.maxAmount) {
        query.lessThanOrEqualTo('amount', filters.maxAmount);
      }
    }

    query.descending('createdAt');
    query.skip((page - 1) * limit);
    query.limit(limit);

    const transactions = await query.find({ useMasterKey: true });
    const totalCount = await query.count({ useMasterKey: true });

    return {
      data: transactions.map(t => t.toJSON()),
      totalCount
    };
  } catch (error) {
    return {
      data: [],
      totalCount: 0,
      error: error.message
    };
  }
}

/**
 * Get alert table data
 */
async function getAlertTableData(filters, page, limit) {
  try {
    const Alert = Parse.Object.extend('Alert');
    const query = new Parse.Query(Alert);

    // Apply filters
    if (filters) {
      if (filters.type) {
        query.equalTo('type', filters.type);
      }
      if (filters.severity) {
        query.equalTo('severity', filters.severity);
      }
      if (filters.isResolved !== undefined) {
        query.equalTo('isResolved', filters.isResolved);
      }
      if (filters.startDate) {
        query.greaterThanOrEqualTo('createdAt', new Date(filters.startDate));
      }
      if (filters.endDate) {
        query.lessThanOrEqualTo('createdAt', new Date(filters.endDate));
      }
    }

    query.descending('createdAt');
    query.skip((page - 1) * limit);
    query.limit(limit);

    const alerts = await query.find({ useMasterKey: true });
    const totalCount = await query.count({ useMasterKey: true });

    return {
      data: alerts.map(a => a.toJSON()),
      totalCount
    };
  } catch (error) {
    return {
      data: [],
      totalCount: 0,
      error: error.message
    };
  }
}

/**
 * Get case table data
 */
async function getCaseTableData(filters, page, limit) {
  try {
    const Case = Parse.Object.extend('Case');
    const query = new Parse.Query(Case);

    // Apply filters
    if (filters) {
      if (filters.caseType) {
        query.equalTo('caseType', filters.caseType);
      }
      if (filters.status) {
        query.equalTo('status', filters.status);
      }
      if (filters.priority) {
        query.equalTo('priority', filters.priority);
      }
      if (filters.assignedTo) {
        query.equalTo('assignedTo', filters.assignedTo);
      }
      if (filters.startDate) {
        query.greaterThanOrEqualTo('createdAt', new Date(filters.startDate));
      }
      if (filters.endDate) {
        query.lessThanOrEqualTo('createdAt', new Date(filters.endDate));
      }
    }

    query.descending('createdAt');
    query.skip((page - 1) * limit);
    query.limit(limit);

    const cases = await query.find({ useMasterKey: true });
    const totalCount = await query.count({ useMasterKey: true });

    return {
      data: cases.map(c => c.toJSON()),
      totalCount
    };
  } catch (error) {
    return {
      data: [],
      totalCount: 0,
      error: error.message
    };
  }
}

/**
 * Get report table data
 */
async function getReportTableData(filters, page, limit) {
  try {
    const Report = Parse.Object.extend('Report');
    const query = new Parse.Query(Report);

    // Apply filters
    if (filters) {
      if (filters.reportType) {
        query.equalTo('reportType', filters.reportType);
      }
      if (filters.status) {
        query.equalTo('status', filters.status);
      }
      if (filters.startDate) {
        query.greaterThanOrEqualTo('createdAt', new Date(filters.startDate));
      }
      if (filters.endDate) {
        query.lessThanOrEqualTo('createdAt', new Date(filters.endDate));
      }
    }

    query.descending('createdAt');
    query.skip((page - 1) * limit);
    query.limit(limit);

    const reports = await query.find({ useMasterKey: true });
    const totalCount = await query.count({ useMasterKey: true });

    return {
      data: reports.map(r => r.toJSON()),
      totalCount
    };
  } catch (error) {
    return {
      data: [],
      totalCount: 0,
      error: error.message
    };
  }
}

/**
 * Get user table data
 */
async function getUserTableData(filters, page, limit) {
  try {
    const User = Parse.Query(Parse.User);

    // Apply filters
    if (filters) {
      if (filters.role) {
        User.equalTo('role', filters.role);
      }
      if (filters.status) {
        User.equalTo('status', filters.status);
      }
      if (filters.department) {
        User.equalTo('department', filters.department);
      }
    }

    User.descending('createdAt');
    User.skip((page - 1) * limit);
    User.limit(limit);

    const users = await User.find({ useMasterKey: true });
    const totalCount = await User.count({ useMasterKey: true });

    return {
      data: users.map(u => ({
        id: u.id,
        firstName: u.get('firstName'),
        lastName: u.get('lastName'),
        email: u.getEmail(),
        role: u.get('role'),
        department: u.get('department'),
        status: u.get('status'),
        createdAt: u.get('createdAt')
      })),
      totalCount
    };
  } catch (error) {
    return {
      data: [],
      totalCount: 0,
      error: error.message
    };
  }
}
