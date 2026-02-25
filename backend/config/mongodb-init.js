// Script d\'initialisation MongoDB pour SentriAI
// Ce script crée les collections initiales et les indexes nécessaires

// Se connecter à MongoDB
db = db.getSiblingDB('SentriAI');

// Créer les collections et les indexes
print('Initialisation de la base de données SentriAI...');

// Collection Transactions
db.createCollection('Transaction', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['userId', 'amount', 'currency', 'status'],
      properties: {
        userId: {
          bsonType: 'objectId',
          description: 'ID de l\'utilisateur'
        },
        amount: {
          bsonType: 'double',
          description: 'Montant de la transaction'
        },
        currency: {
          bsonType: 'string',
          description: 'Devise de la transaction'
        },
        status: {
          bsonType: 'string',
          enum: ['pending', 'completed', 'failed', 'blocked'],
          description: 'Statut de la transaction'
        },
        amlRiskScore: {
          bsonType: 'double',
          minimum: 0,
          maximum: 100,
          description: 'Score de risque AML'
        },
        createdAt: {
          bsonType: 'date',
          description: 'Date de création'
        }
      }
    }
  }
});

db.Transaction.createIndex({ userId: 1 });
db.Transaction.createIndex({ status: 1 });
db.Transaction.createIndex({ amlRiskScore: -1 });
db.Transaction.createIndex({ createdAt: -1 });
db.Transaction.createIndex({ currency: 1, amount: 1 });

// Collection Alert
db.createCollection('Alert', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['type', 'severity', 'title'],
      properties: {
        userId: {
          bsonType: 'objectId',
          description: 'ID de l\'utilisateur'
        },
        type: {
          bsonType: 'string',
          enum: ['aml', 'security', 'compliance', 'system'],
          description: 'Type d\'alerte'
        },
        severity: {
          bsonType: 'string',
          enum: ['low', 'medium', 'high', 'critical'],
          description: 'Gravité de l\'alerte'
        },
        title: {
          bsonType: 'string',
          description: 'Titre de l\'alerte'
        },
        isResolved: {
          bsonType: 'bool',
          description: 'Statut de résolution'
        },
        assignedTo: {
          bsonType: 'objectId',
          description: 'Utilisateur assigné'
        },
        createdAt: {
          bsonType: 'date',
          description: 'Date de création'
        }
      }
    }
  }
});

db.Alert.createIndex({ userId: 1 });
db.Alert.createIndex({ type: 1 });
db.Alert.createIndex({ severity: 1 });
db.Alert.createIndex({ isResolved: 1 });
db.Alert.createIndex({ createdAt: -1 });

// Collection Case
db.createCollection('Case', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['title', 'caseType', 'priority'],
      properties: {
        title: {
          bsonType: 'string',
          description: 'Titre du cas'
        },
        caseType: {
          bsonType: 'string',
          enum: ['aml', 'kyc', 'sanctions', 'pep', 'compliance', 'investigation'],
          description: 'Type de cas'
        },
        priority: {
          bsonType: 'string',
          enum: ['low', 'medium', 'high', 'critical'],
          description: 'Priorité du cas'
        },
        status: {
          bsonType: 'string',
          enum: ['open', 'in_progress', 'closed', 'on_hold'],
          description: 'Statut du cas'
        },
        assignedTo: {
          bsonType: 'objectId',
          description: 'Utilisateur assigné'
        },
        createdBy: {
          bsonType: 'objectId',
          description: 'Créateur du cas'
        },
        createdAt: {
          bsonType: 'date',
          description: 'Date de création'
        }
      }
    }
  }
});

db.Case.createIndex({ assignedTo: 1 });
db.Case.createIndex({ caseType: 1 });
db.Case.createIndex({ priority: 1 });
db.Case.createIndex({ status: 1 });
db.Case.createIndex({ createdAt: -1 });

// Collection KYCVerification
db.createCollection('KYCVerification', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['userId', 'status'],
      properties: {
        userId: {
          bsonType: 'objectId',
          description: 'ID de l\'utilisateur'
        },
        status: {
          bsonType: 'string',
          enum: ['pending', 'approved', 'rejected'],
          description: 'Statut de vérification'
        },
        verificationType: {
          bsonType: 'string',
          description: 'Type de vérification'
        },
        riskScore: {
          bsonType: 'double',
          minimum: 0,
          maximum: 100,
          description: 'Score de risque'
        },
        createdAt: {
          bsonType: 'date',
          description: 'Date de création'
        }
      }
    }
  }
});

db.KYCVerification.createIndex({ userId: 1 });
db.KYCVerification.createIndex({ status: 1 });
db.KYCVerification.createIndex({ riskScore: -1 });
db.KYCVerification.createIndex({ createdAt: -1 });

// Collection ComplianceReport
db.createCollection('ComplianceReport', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['reportName', 'reportType'],
      properties: {
        reportName: {
          bsonType: 'string',
          description: 'Nom du rapport'
        },
        reportType: {
          bsonType: 'string',
          enum: ['aml', 'kyc', 'sanctions', 'pep', 'compliance'],
          description: 'Type de rapport'
        },
        status: {
          bsonType: 'string',
          enum: ['pending', 'generating', 'completed', 'failed'],
          description: 'Statut du rapport'
        },
        generatedBy: {
          bsonType: 'objectId',
          description: 'Générateur du rapport'
        },
        startDate: {
          bsonType: 'date',
          description: 'Date de début'
        },
        endDate: {
          bsonType: 'date',
          description: 'Date de fin'
        }
      }
    }
  }
});

db.ComplianceReport.createIndex({ generatedBy: 1 });
db.ComplianceReport.createIndex({ reportType: 1 });
db.ComplianceReport.createIndex({ status: 1 });
db.ComplianceReport.createIndex({ startDate: -1 });

// Collection AuditLog
db.createCollection('AuditLog', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['userId', 'action'],
      properties: {
        userId: {
          bsonType: 'objectId',
          description: 'ID de l\'utilisateur'
        },
        userEmail: {
          bsonType: 'string',
          description: 'Email de l\'utilisateur'
        },
        action: {
          bsonType: 'string',
          description: 'Action effectuée'
        },
        details: {
          bsonType: 'object',
          description: 'Détails de l\'action'
        },
        timestamp: {
          bsonType: 'date',
          description: 'Horodatage'
        }
      }
    }
  }
});

db.AuditLog.createIndex({ userId: 1 });
db.AuditLog.createIndex({ action: 1 });
db.AuditLog.createIndex({ timestamp: -1 });
db.AuditLog.createIndex({ userId: 1, timestamp: -1 });

print('Initialisation de la base de données terminée avec succès !');
