// SentriAI Data Schemas for Back4App
// Ce fichier définit toutes les classes de données nécessaires pour la plateforme

module.exports = {
  // Classes Principales
  User: {
    className: '_User',
    fields: [
      { name: 'firstName', type: 'String' },
      { name: 'lastName', type: 'String' },
      { name: 'role', type: 'String', defaultValue: 'analyst' },
      { name: 'department', type: 'String' },
      { name: 'phone', type: 'String' },
      { name: 'locale', type: 'String', defaultValue: 'fr-FR' },
      { name: 'timezone', type: 'String', defaultValue: 'Europe/Paris' },
      { name: 'avatar', type: 'File' },
      { name: 'isActive', type: 'Boolean', defaultValue: true },
      { name: 'lastLoginAt', type: 'Date' },
      { name: 'frontendPreferences', type: 'Object' },
      { name: 'navigationPreferences', type: 'Object' },
      { name: 'notificationPreferences', type: 'Object' },
      { name: 'shortcuts', type: 'Array' }
    ]
  },

  Transaction: {
    className: 'Transaction',
    fields: [
      { name: 'userId', type: 'Pointer', targetClass: '_User' },
      { name: 'amount', type: 'Number' },
      { name: 'currency', type: 'String', defaultValue: 'EUR' },
      { name: 'status', type: 'String', defaultValue: 'pending' },
      { name: 'amlRiskScore', type: 'Number', defaultValue: 0 },
      { name: 'description', type: 'String' },
      { name: 'category', type: 'String' },
      { name: 'sourceAccount', type: 'String' },
      { name: 'destinationAccount', type: 'String' },
      { name: 'transactionType', type: 'String' },
      { name: 'reference', type: 'String' },
      { name: 'metadata', type: 'Object' },
      { name: 'isFlagged', type: 'Boolean', defaultValue: false },
      { name: 'flagReason', type: 'String' },
      { name: 'relatedAlerts', type: 'Array' },
      { name: 'relatedCases', type: 'Array' }
    ]
  },

  Alert: {
    className: 'Alert',
    fields: [
      { name: 'userId', type: 'Pointer', targetClass: '_User' },
      { name: 'type', type: 'String' },
      { name: 'severity', type: 'String', defaultValue: 'medium' },
      { name: 'title', type: 'String' },
      { name: 'description', type: 'String' },
      { name: 'status', type: 'String', defaultValue: 'open' },
      { name: 'isResolved', type: 'Boolean', defaultValue: false },
      { name: 'resolvedAt', type: 'Date' },
      { name: 'resolvedBy', type: 'Pointer', targetClass: '_User' },
      { name: 'assignedTo', type: 'Pointer', targetClass: '_User' },
      { name: 'relatedTransactionId', type: 'String' },
      { name: 'relatedCaseId', type: 'String' },
      { name: 'metadata', type: 'Object' },
      { name: 'channels', type: 'Array' },
      { name: 'recipients', type: 'Array' },
      { name: 'priority', type: 'String', defaultValue: 'medium' }
    ]
  },

  Case: {
    className: 'Case',
    fields: [
      { name: 'title', type: 'String' },
      { name: 'description', type: 'String' },
      { name: 'caseType', type: 'String' },
      { name: 'priority', type: 'String', defaultValue: 'medium' },
      { name: 'status', type: 'String', defaultValue: 'open' },
      { name: 'assignedTo', type: 'Pointer', targetClass: '_User' },
      { name: 'createdBy', type: 'Pointer', targetClass: '_User' },
      { name: 'relatedTransactionId', type: 'String' },
      { name: 'relatedAlertIds', type: 'Array' },
      { name: 'evidence', type: 'Array' },
      { name: 'timeline', type: 'Array' },
      { name: 'notes', type: 'Array' },
      { name: 'attachments', type: 'Array' },
      { name: 'resolution', type: 'String' },
      { name: 'resolvedAt', type: 'Date' },
      { name: 'closedBy', type: 'Pointer', targetClass: '_User' },
      { name: 'metadata', type: 'Object' }
    ]
  },

  KYCVerification: {
    className: 'KYCVerification',
    fields: [
      { name: 'userId', type: 'Pointer', targetClass: '_User' },
      { name: 'status', type: 'String', defaultValue: 'pending' },
      { name: 'verificationType', type: 'String' },
      { name: 'documentType', type: 'String' },
      { name: 'documentFront', type: 'File' },
      { name: 'documentBack', type: 'File' },
      { name: 'selfie', type: 'File' },
      { name: 'biometricData', type: 'Object' },
      { name: 'verificationResult', type: 'Object' },
      { name: 'riskScore', type: 'Number', defaultValue: 0 },
      { name: 'verifiedAt', type: 'Date' },
      { name: 'expiresAt', type: 'Date' },
      { name: 'metadata', type: 'Object' }
    ]
  },

  ComplianceReport: {
    className: 'ComplianceReport',
    fields: [
      { name: 'reportName', type: 'String' },
      { name: 'reportType', type: 'String' },
      { name: 'status', type: 'String', defaultValue: 'pending' },
      { name: 'generatedBy', type: 'Pointer', targetClass: '_User' },
      { name: 'startDate', type: 'Date' },
      { name: 'endDate', type: 'Date' },
      { name: 'data', type: 'Object' },
      { name: 'summary', type: 'Object' },
      { name: 'fileUrl', type: 'String' },
      { name: 'format', type: 'String', defaultValue: 'pdf' },
      { name: 'generatedAt', type: 'Date' },
      { name: 'metadata', type: 'Object' }
    ]
  },

  AuditLog: {
    className: 'AuditLog',
    fields: [
      { name: 'userId', type: 'Pointer', targetClass: '_User' },
      { name: 'userEmail', type: 'String' },
      { name: 'action', type: 'String' },
      { name: 'details', type: 'Object' },
      { name: 'ipAddress', type: 'String' },
      { name: 'userAgent', type: 'String' },
      { name: 'timestamp', type: 'Date' },
      { name: 'metadata', type: 'Object' }
    ]
  },

  // Classes de Configuration
  FrontendConfig: {
    className: 'FrontendConfig',
    fields: [
      { name: 'general', type: 'Object' },
      { name: 'ui', type: 'Object' },
      { name: 'features', type: 'Object' },
      { name: 'performance', type: 'Object' },
      { name: 'security', type: 'Object' },
      { name: 'integrations', type: 'Object' },
      { name: 'createdBy', type: 'Pointer', targetClass: '_User' },
      { name: 'createdAt', type: 'Date' },
      { name: 'updatedAt', type: 'Date' }
    ]
  },

  Theme: {
    className: 'Theme',
    fields: [
      { name: 'themeName', type: 'String' },
      { name: 'themeType', type: 'String', defaultValue: 'light' },
      { name: 'colors', type: 'Object' },
      { name: 'typography', type: 'Object' },
      { name: 'spacing', type: 'Object' },
      { name: 'breakpoints', type: 'Object' },
      { name: 'components', type: 'Object' },
      { name: 'version', type: 'String', defaultValue: '1.0' },
      { name: 'isActive', type: 'Boolean', defaultValue: false },
      { name: 'createdBy', type: 'Pointer', targetClass: '_User' },
      { name: 'createdAt', type: 'Date' },
      { name: 'updatedAt', type: 'Date' }
    ]
  },

  FrontendComponent: {
    className: 'FrontendComponent',
    fields: [
      { name: 'componentName', type: 'String' },
      { name: 'componentType', type: 'String' },
      { name: 'category', type: 'String' },
      { name: 'description', type: 'String' },
      { name: 'props', type: 'Object' },
      { name: 'state', type: 'Object' },
      { name: 'dependencies', type: 'Array' },
      { name: 'version', type: 'String', defaultValue: '1.0' },
      { name: 'isActive', type: 'Boolean', defaultValue: true },
      { name: 'createdBy', type: 'Pointer', targetClass: '_User' },
      { name: 'createdAt', type: 'Date' },
      { name: 'updatedAt', type: 'Date' }
    ]
  },

  UIComponent: {
    className: 'UIComponent',
    fields: [
      { name: 'componentName', type: 'String' },
      { name: 'componentType', type: 'String' },
      { name: 'category', type: 'String' },
      { name: 'description', type: 'String' },
      { name: 'props', type: 'Object' },
      { name: 'styles', type: 'Object' },
      { name: 'dependencies', type: 'Array' },
      { name: 'version', type: 'String', defaultValue: '1.0' },
      { name: 'isActive', type: 'Boolean', defaultValue: true },
      { name: 'createdBy', type: 'Pointer', targetClass: '_User' },
      { name: 'createdAt', type: 'Date' },
      { name: 'updatedAt', type: 'Date' }
    ]
  },

  FeatureFlag: {
    className: 'FeatureFlag',
    fields: [
      { name: 'name', type: 'String' },
      { name: 'description', type: 'String' },
      { name: 'enabled', type: 'Boolean', defaultValue: false },
      { name: 'rolloutPercentage', type: 'Number', defaultValue: 0 },
      { name: 'targetUsers', type: 'Array' },
      { name: 'targetRoles', type: 'Array' },
      { name: 'isActive', type: 'Boolean', defaultValue: true },
      { name: 'createdBy', type: 'Pointer', targetClass: '_User' },
      { name: 'createdAt', type: 'Date' },
      { name: 'updatedAt', type: 'Date' }
    ]
  },

  // Classes de Sécurité
  Role: {
    className: '_Role',
    fields: [
      { name: 'name', type: 'String' },
      { name: 'description', type: 'String' },
      { name: 'permissions', type: 'Array' },
      { name: 'isActive', type: 'Boolean', defaultValue: true },
      { name: 'createdAt', type: 'Date' },
      { name: 'updatedAt', type: 'Date' }
    ]
  },

  Permission: {
    className: 'Permission',
    fields: [
      { name: 'name', type: 'String' },
      { name: 'description', type: 'String' },
      { name: 'resource', type: 'String' },
      { name: 'action', type: 'String' },
      { name: 'isActive', type: 'Boolean', defaultValue: true },
      { name: 'createdAt', type: 'Date' },
      { name: 'updatedAt', type: 'Date' }
    ]
  },

  UserPermission: {
    className: 'UserPermission',
    fields: [
      { name: 'userId', type: 'Pointer', targetClass: '_User' },
      { name: 'permissionId', type: 'Pointer', targetClass: 'Permission' },
      { name: 'grantedBy', type: 'Pointer', targetClass: '_User' },
      { name: 'expiresAt', type: 'Date' },
      { name: 'isActive', type: 'Boolean', defaultValue: true },
      { name: 'createdAt', type: 'Date' }
    ]
  },

  Session: {
    className: '_Session',
    fields: [
      { name: 'user', type: 'Pointer', targetClass: '_User' },
      { name: 'ipAddress', type: 'String' },
      { name: 'userAgent', type: 'String' },
      { name: 'deviceInfo', type: 'Object' },
      { name: 'location', type: 'Object' },
      { name: 'createdAt', type: 'Date' },
      { name: 'expiresAt', type: 'Date' }
    ]
  },

  // Classes de Test
  TestResult: {
    className: 'TestResult',
    fields: [
      { name: 'testType', type: 'String' },
      { name: 'testScope', type: 'String' },
      { name: 'results', type: 'Object' },
      { name: 'status', type: 'String', defaultValue: 'completed' },
      { name: 'executedBy', type: 'Pointer', targetClass: '_User' },
      { name: 'executedAt', type: 'Date' }
    ]
  }
};
