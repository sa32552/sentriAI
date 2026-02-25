module.exports = {
  // Parse Server Configuration
  parse: {
    appId: process.env.APP_ID || 'sentriai-app',
    masterKey: process.env.MASTER_KEY || 'your-master-key',
    serverURL: process.env.SERVER_URL || 'http://localhost:1337/parse',
    databaseURI: process.env.DATABASE_URI || 'mongodb://localhost:27017/sentriai',
    cloud: './cloud',

    // Security Settings
    verifyUserEmails: true,
    emailAdapter: {
      module: '@parse/simple-mailgun-adapter',
      options: {
        apiKey: process.env.MAILGUN_API_KEY,
        domain: process.env.MAILGUN_DOMAIN,
        fromAddress: 'noreply@sentriai.com',
        fromName: 'SentriAI'
      }
    },

    // Rate Limiting
    rateLimit: [
      {
        path: '*',
        requestPath: '*',
        requestMethod: '*',
        requestCount: 100,
        requestTimeWindowSeconds: 60,
        errorResponseMessage: 'Too many requests',
        includeHeaders: false
      }
    ],

    // Session Settings
    sessionLength: 86400, // 24 hours
    maxLimit: 1000,

    // Security
    allowClientClassCreation: false,
    enableAnonymousUsers: false,

    // Live Query
    liveQuery: {
      classNames: ['Transaction', 'Alert', 'AuditLog']
    }
  },

  // Stripe Configuration
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || '',
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
  },

  // Fraud Detection Configuration
  fraudDetection: {
    // Risk thresholds (0-100)
    thresholds: {
      low: 25,
      medium: 50,
      high: 75,
      critical: 90
    },

    // Rules configuration
    rules: {
      // Amount-based rules
      amountThreshold: 10000, // Above this amount, increase risk score
      amountMultiplier: 2, // Multiplier for amount-based risk

      // Frequency-based rules
      frequencyThreshold: 10, // Number of transactions in time window
      frequencyWindow: 3600, // Time window in seconds (1 hour)
      frequencyMultiplier: 1.5,

      // Location-based rules
      unusualLocationMultiplier: 2,
      rapidLocationChangeMultiplier: 2.5,

      // Pattern-based rules
      patternThreshold: 0.8, // Similarity threshold for pattern matching
      patternMultiplier: 1.5,

      // Velocity-based rules
      velocityThreshold: 5, // Transactions per minute
      velocityMultiplier: 2
    },

    // Machine Learning Configuration
    ml: {
      enabled: true,
      modelPath: './models/fraud_detection',
      retrainInterval: 86400, // Retrain model every 24 hours
      minTrainingSamples: 1000
    }
  },

  // Alert Configuration
  alerts: {
    // Auto-resolve alerts after time period (in seconds)
    autoResolveAfter: 604800, // 7 days

    // Alert escalation
    escalation: {
      low: {
        timeToEscalate: 86400, // 24 hours
        escalateTo: 'medium'
      },
      medium: {
        timeToEscalate: 43200, // 12 hours
        escalateTo: 'high'
      },
      high: {
        timeToEscalate: 21600, // 6 hours
        escalateTo: 'critical'
      }
    }
  },

  // Audit Log Configuration
  audit: {
    enabled: true,
    logLevel: 'info', // 'debug', 'info', 'warn', 'error'
    retentionPeriod: 7776000, // 90 days in seconds
    sensitiveFields: ['password', 'creditCard', 'ssn', 'bankAccount']
  }
};
