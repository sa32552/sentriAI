const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Frontend Forms Management

/**
 * Get form schemas
 */
Parse.Cloud.define('getFormSchemas', async (request) => {
  const user = request.user;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const schemas = await getAvailableFormSchemas();
    return schemas;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get available form schemas
 */
async function getAvailableFormSchemas() {
  const schemas = [
    {
      id: 'transaction-form',
      name: 'Transaction Form',
      description: 'Formulaire de transaction',
      category: 'transactions',
      fields: [
        {
          name: 'amount',
          type: 'number',
          label: 'Montant',
          required: true,
          validation: {
            min: 0.01,
            max: 1000000,
            step: 0.01
          },
          ui: {
            component: 'input',
            placeholder: 'Entrez le montant',
            prefix: '$'
          }
        },
        {
          name: 'currency',
          type: 'select',
          label: 'Devise',
          required: true,
          options: [
            { value: 'USD', label: 'Dollar américain' },
            { value: 'EUR', label: 'Euro' },
            { value: 'GBP', label: 'Livre sterling' },
            { value: 'JPY', label: 'Yen japonais' },
            { value: 'CHF', label: 'Franc suisse' }
          ],
          ui: {
            component: 'select',
            placeholder: 'Sélectionnez la devise'
          }
        },
        {
          name: 'description',
          type: 'textarea',
          label: 'Description',
          required: false,
          validation: {
            maxLength: 500
          },
          ui: {
            component: 'textarea',
            placeholder: 'Description de la transaction (optionnel)',
            rows: 3
          }
        },
        {
          name: 'date',
          type: 'date',
          label: 'Date',
          required: true,
          ui: {
            component: 'date-picker',
            placeholder: 'Sélectionnez la date'
          }
        },
        {
          name: 'category',
          type: 'select',
          label: 'Catégorie',
          required: true,
          options: [
            { value: 'transfer', label: 'Virement' },
            { value: 'payment', label: 'Paiement' },
            { value: 'deposit', label: 'Dépôt' },
            { value: 'withdrawal', label: 'Retrait' }
          ],
          ui: {
            component: 'select',
            placeholder: 'Sélectionnez la catégorie'
          }
        }
      ]
    },
    {
      id: 'alert-form',
      name: 'Alert Form',
      description: 'Formulaire d\'alerte',
      category: 'alerts',
      fields: [
        {
          name: 'type',
          type: 'select',
          label: 'Type d\'alerte',
          required: true,
          options: [
            { value: 'aml', label: 'AML' },
            { value: 'security', label: 'Sécurité' },
            { value: 'compliance', label: 'Conformité' },
            { value: 'system', label: 'Système' },
            { value: 'performance', label: 'Performance' }
          ],
          ui: {
            component: 'select',
            placeholder: 'Sélectionnez le type d\'alerte'
          }
        },
        {
          name: 'severity',
          type: 'select',
          label: 'Gravité',
          required: true,
          options: [
            { value: 'low', label: 'Faible' },
            { value: 'medium', label: 'Moyenne' },
            { value: 'high', label: 'Élevée' },
            { value: 'critical', label: 'Critique' }
          ],
          ui: {
            component: 'select',
            placeholder: 'Sélectionnez la gravité'
          }
        },
        {
          name: 'title',
          type: 'text',
          label: 'Titre',
          required: true,
          validation: {
            minLength: 5,
            maxLength: 100
          },
          ui: {
            component: 'input',
            placeholder: 'Titre de l\'alerte'
          }
        },
        {
          name: 'description',
          type: 'textarea',
          label: 'Description',
          required: true,
          validation: {
            maxLength: 500
          },
          ui: {
            component: 'textarea',
            placeholder: 'Description de l\'alerte',
            rows: 3
          }
        },
        {
          name: 'relatedTransactionId',
          type: 'text',
          label: 'Transaction associée',
          required: false,
          ui: {
            component: 'input',
            placeholder: 'ID de la transaction (optionnel)'
          }
        },
        {
          name: 'assignedTo',
          type: 'text',
          label: 'Assigné à',
          required: false,
          ui: {
            component: 'input',
            placeholder: 'Utilisateur assigné (optionnel)'
          }
        }
      ]
    },
    {
      id: 'case-form',
      name: 'Case Form',
      description: 'Formulaire de cas',
      category: 'cases',
      fields: [
        {
          name: 'title',
          type: 'text',
          label: 'Titre',
          required: true,
          validation: {
            minLength: 5,
            maxLength: 100
          },
          ui: {
            component: 'input',
            placeholder: 'Titre du cas'
          }
        },
        {
          name: 'description',
          type: 'textarea',
          label: 'Description',
          required: true,
          validation: {
            maxLength: 1000
          },
          ui: {
            component: 'textarea',
            placeholder: 'Description détaillée du cas',
            rows: 5
          }
        },
        {
          name: 'caseType',
          type: 'select',
          label: 'Type de cas',
          required: true,
          options: [
            { value: 'aml', label: 'AML' },
            { value: 'kyc', label: 'KYC' },
            { value: 'sanctions', label: 'Sanctions' },
            { value: 'pep', label: 'PEP' },
            { value: 'compliance', label: 'Conformité' },
            { value: 'investigation', label: 'Enquête' },
            { value: 'other', label: 'Autre' }
          ],
          ui: {
            component: 'select',
            placeholder: 'Sélectionnez le type de cas'
          }
        },
        {
          name: 'priority',
          type: 'select',
          label: 'Priorité',
          required: true,
          options: [
            { value: 'low', label: 'Faible' },
            { value: 'medium', label: 'Moyenne' },
            { value: 'high', label: 'Élevée' },
            { value: 'critical', label: 'Critique' }
          ],
          ui: {
            component: 'select',
            placeholder: 'Sélectionnez la priorité'
          }
        },
        {
          name: 'assignedTo',
          type: 'text',
          label: 'Assigné à',
          required: true,
          ui: {
            component: 'input',
            placeholder: 'Utilisateur assigné'
          }
        },
        {
          name: 'relatedTransactionId',
          type: 'text',
          label: 'Transaction associée',
          required: false,
          ui: {
            component: 'input',
            placeholder: 'ID de la transaction (optionnel)'
          }
        },
        {
          name: 'relatedAlertId',
          type: 'text',
          label: 'Alerte associée',
          required: false,
          ui: {
            component: 'input',
            placeholder: 'ID de l\'alerte (optionnel)'
          }
        },
        {
          name: 'evidence',
          type: 'file-upload',
          label: 'Preuves',
          required: false,
          validation: {
            allowedTypes: ['pdf', 'doc', 'docx', 'jpg', 'png', 'jpeg'],
            maxSize: 10485760 // 10MB
          },
          ui: {
            component: 'file-upload',
            placeholder: 'Téléchargez les preuves',
            accept: '.pdf,.doc,.docx,.jpg,.png,.jpeg'
          }
        }
      ]
    },
    {
      id: 'user-form',
      name: 'User Form',
      description: 'Formulaire utilisateur',
      category: 'users',
      fields: [
        {
          name: 'firstName',
          type: 'text',
          label: 'Prénom',
          required: true,
          validation: {
            minLength: 2,
            maxLength: 50,
            pattern: '^[a-zA-Zàâäéèêëïîôùç\s-]+$'
          },
          ui: {
            component: 'input',
            placeholder: 'Prénom'
          }
        },
        {
          name: 'lastName',
          type: 'text',
          label: 'Nom',
          required: true,
          validation: {
            minLength: 2,
            maxLength: 50,
            pattern: '^[a-zA-Zàâäéèêëïîôùç\s-]+$'
          },
          ui: {
            component: 'input',
            placeholder: 'Nom'
          }
        },
        {
          name: 'email',
          type: 'email',
          label: 'Email',
          required: true,
          validation: {
            pattern: '^[\w-.]+@[\w-.]+\.[a-zA-Z]{2,}$'
          },
          ui: {
            component: 'input',
            placeholder: 'Email',
            type: 'email'
          }
        },
        {
          name: 'phone',
          type: 'tel',
          label: 'Téléphone',
          required: false,
          validation: {
            pattern: '^[+]?[0-9]{10,}$'
          },
          ui: {
            component: 'input',
            placeholder: '+33 1 23 45 67 89'
          }
        },
        {
          name: 'role',
          type: 'select',
          label: 'Rôle',
          required: true,
          options: [
            { value: 'admin', label: 'Administrateur' },
            { value: 'analyst', label: 'Analyste' },
            { value: 'compliance_officer', label: 'Officier de conformité' },
            { value: 'investigator', label: 'Enquêteur' },
            { value: 'viewer', label: 'Lecteur' }
          ],
          ui: {
            component: 'select',
            placeholder: 'Sélectionnez le rôle'
          }
        },
        {
          name: 'department',
          type: 'text',
          label: 'Département',
          required: false,
          ui: {
            component: 'input',
            placeholder: 'Département (optionnel)'
          }
        },
        {
          name: 'timezone',
          type: 'select',
          label: 'Fuseau horaire',
          required: true,
          options: [
            { value: 'UTC', label: 'UTC' },
            { value: 'America/New_York', label: 'New York' },
            { value: 'Europe/London', label: 'Londres' },
            { value: 'Europe/Paris', label: 'Paris' },
            { value: 'Asia/Tokyo', label: 'Tokyo' },
            { value: 'Australia/Sydney', label: 'Sydney' }
          ],
          ui: {
            component: 'select',
            placeholder: 'Sélectionnez le fuseau horaire'
          }
        },
        {
          name: 'language',
          type: 'select',
          label: 'Langue',
          required: true,
          options: [
            { value: 'fr', label: 'Français' },
            { value: 'en', label: 'Anglais' },
            { value: 'es', label: 'Espagnol' },
            { value: 'de', label: 'Allemand' },
            { value: 'it', label: 'Italien' }
          ],
          ui: {
            component: 'select',
            placeholder: 'Sélectionnez la langue'
          }
        },
        {
          name: 'notificationPreferences',
          type: 'checkbox-group',
          label: 'Préférences de notification',
          required: false,
          options: [
            {
              name: 'emailNotifications',
              label: 'Notifications par email',
              checked: true
            },
            {
              name: 'smsNotifications',
              label: 'Notifications par SMS',
              checked: false
            },
            {
              name: 'pushNotifications',
              label: 'Notifications push',
              checked: true
            },
            {
              name: 'inAppNotifications',
              label: 'Notifications in-app',
              checked: true
            }
          ],
          ui: {
            component: 'checkbox-group'
          }
        }
      ]
    },
    {
      id: 'report-form',
      name: 'Report Form',
      description: 'Formulaire de rapport',
      category: 'reports',
      fields: [
        {
          name: 'reportType',
          type: 'select',
          label: 'Type de rapport',
          required: true,
          options: [
            { value: 'aml', label: 'AML' },
            { value: 'kyc', label: 'KYC' },
            { value: 'compliance', label: 'Conformité' },
            { value: 'sanctions', label: 'Sanctions' },
            { value: 'pep', label: 'PEP' },
            { value: 'transaction', label: 'Transactions' },
            { value: 'case', label: 'Cas' },
            { value: 'system', label: 'Système' }
          ],
          ui: {
            component: 'select',
            placeholder: 'Sélectionnez le type de rapport'
          }
        },
        {
          name: 'dateRange',
          type: 'date-range',
          label: 'Période',
          required: true,
          ui: {
            component: 'date-range',
            placeholder: 'Sélectionnez la période'
          }
        },
        {
          name: 'format',
          type: 'select',
          label: 'Format',
          required: true,
          options: [
            { value: 'pdf', label: 'PDF' },
            { value: 'excel', label: 'Excel' },
            { value: 'csv', label: 'CSV' }
          ],
          ui: {
            component: 'select',
            placeholder: 'Sélectionnez le format'
          }
        },
        {
          name: 'includeDetails',
          type: 'checkbox',
          label: 'Inclure les détails',
          required: false,
          checked: true,
          ui: {
            component: 'checkbox'
          }
        },
        {
          name: 'filters',
          type: 'object',
          label: 'Filtres',
          required: false,
          ui: {
            component: 'filters'
          }
        }
      ]
    },
    {
      id: 'settings-form',
      name: 'Settings Form',
      description: 'Formulaire de paramètres',
      category: 'settings',
      fields: [
        {
          name: 'general',
          type: 'section',
          label: 'Paramètres généraux',
          fields: [
            {
              name: 'appName',
              type: 'text',
              label: 'Nom de l\'application',
              required: true,
              ui: {
                component: 'input',
                placeholder: 'SentriAI'
              }
            },
            {
              name: 'timezone',
              type: 'select',
              label: 'Fuseau horaire',
              required: true,
              options: [
                { value: 'UTC', label: 'UTC' },
                { value: 'America/New_York', label: 'New York' },
                { value: 'Europe/London', label: 'Londres' },
                { value: 'Europe/Paris', label: 'Paris' }
              ],
              ui: {
                component: 'select'
              }
            },
            {
              name: 'language',
              type: 'select',
              label: 'Langue',
              required: true,
              options: [
                { value: 'fr', label: 'Français' },
                { value: 'en', label: 'Anglais' },
                { value: 'es', label: 'Espagnol' },
                { value: 'de', label: 'Allemand' }
              ],
              ui: {
                component: 'select'
              }
            }
          ]
        },
        {
          name: 'security',
          type: 'section',
          label: 'Paramètres de sécurité',
          fields: [
            {
              name: 'sessionTimeout',
              type: 'number',
              label: 'Délai d\'expiration de session',
              required: true,
              validation: {
                min: 300,
                max: 86400,
                step: 300
              },
              ui: {
                component: 'input',
                suffix: 'secondes'
              }
            },
            {
              name: 'mfaRequired',
              type: 'checkbox',
              label: 'MFA requis',
              required: false,
              checked: false,
              ui: {
                component: 'checkbox'
              }
            },
            {
              name: 'passwordPolicy',
              type: 'object',
              label: 'Politique de mot de passe',
              required: false,
              fields: [
                {
                  name: 'minLength',
                  type: 'number',
                  label: 'Longueur minimale',
                  required: true,
                  validation: {
                    min: 8,
                    max: 32
                  },
                  ui: {
                    component: 'input',
                    suffix: 'caractères'
                  }
                },
                {
                  name: 'requireUppercase',
                  type: 'checkbox',
                  label: 'Majuscule requise',
                  required: false,
                  checked: true,
                  ui: {
                    component: 'checkbox'
                  }
                },
                {
                  name: 'requireLowercase',
                  type: 'checkbox',
                  label: 'Minuscule requise',
                  required: false,
                  checked: true,
                  ui: {
                    component: 'checkbox'
                  }
                },
                {
                  name: 'requireNumbers',
                  type: 'checkbox',
                  label: 'Chiffres requis',
                  required: false,
                  checked: true,
                  ui: {
                    component: 'checkbox'
                  }
                },
                {
                  name: 'requireSpecialChars',
                  type: 'checkbox',
                  label: 'Caractères spéciaux requis',
                  required: false,
                  checked: false,
                  ui: {
                    component: 'checkbox'
                  }
                }
              ],
              ui: {
                component: 'object'
              }
            }
          ]
        },
        {
          name: 'notifications',
          type: 'section',
          label: 'Paramètres de notification',
          fields: [
            {
              name: 'emailEnabled',
              type: 'checkbox',
              label: 'Notifications par email',
              required: false,
              checked: true,
              ui: {
                component: 'checkbox'
              }
            },
            {
              name: 'smsEnabled',
              type: 'checkbox',
              label: 'Notifications par SMS',
              required: false,
              checked: false,
              ui: {
                component: 'checkbox'
              }
            },
            {
              name: 'pushEnabled',
              type: 'checkbox',
              label: 'Notifications push',
              required: false,
              checked: true,
              ui: {
                component: 'checkbox'
              }
            },
            {
              name: 'inAppEnabled',
              type: 'checkbox',
              label: 'Notifications in-app',
              required: false,
              checked: true,
              ui: {
                component: 'checkbox'
              }
            },
            {
              name: 'alertTypes',
              type: 'checkbox-group',
              label: 'Types d\'alertes',
              required: false,
              options: [
                {
                  name: 'criticalAlerts',
                  label: 'Alertes critiques',
                  checked: true
                },
                {
                  name: 'highAlerts',
                  label: 'Alertes élevées',
                  checked: true
                },
                {
                  name: 'mediumAlerts',
                  label: 'Alertes moyennes',
                  checked: true
                },
                {
                  name: 'lowAlerts',
                  label: 'Alertes faibles',
                  checked: false
                }
              ],
              ui: {
                component: 'checkbox-group'
              }
            }
          ]
        },
        {
          name: 'integrations',
          type: 'section',
          label: 'Intégrations',
          fields: [
            {
              name: 'stripeEnabled',
              type: 'checkbox',
              label: 'Stripe activé',
              required: false,
              checked: false,
              ui: {
                component: 'checkbox'
              }
            },
            {
              name: 'sanctionsEnabled',
              type: 'checkbox',
              label: 'Sanctions activé',
              required: false,
              checked: false,
              ui: {
                component: 'checkbox'
              }
            },
            {
              name: 'pepEnabled',
              type: 'checkbox',
              label: 'PEP activé',
              required: false,
              checked: false,
              ui: {
                component: 'checkbox'
              }
            }
          ]
        }
      ]
    }
  ];

  return schemas;
}
