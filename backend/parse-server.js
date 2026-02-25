const express = require('express');
const ParseServer = require('parse-server').ParseServer;
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');

// Load environment variables
require('dotenv').config();

const app = express();

// Security middleware
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));

// CORS configuration
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Parse-Application-Id', 'X-Parse-Master-Key']
}));

// Compression middleware
app.use(compression());

// Logging middleware
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('combined'));
}

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW) * 60 * 1000 || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: 'Too many requests from this IP, please try again later.'
});
app.use('/parse', limiter);

// Parse Server configuration
const api = new ParseServer({
  appName: 'SentriAI',
  databaseURI: process.env.DATABASE_URI || process.env.PARSE_SERVER_DATABASE_URI,
  cloud: path.join(__dirname, 'cloud/index.js'),
  appId: process.env.PARSE_APP_ID || process.env.PARSE_SERVER_APPLICATION_ID,
  masterKey: process.env.PARSE_MASTER_KEY || process.env.PARSE_SERVER_MASTER_KEY,
  javascriptKey: process.env.PARSE_JAVASCRIPT_KEY || process.env.PARSE_SERVER_JAVASCRIPT_KEY,
  restAPIKey: process.env.PARSE_REST_API_KEY || process.env.PARSE_SERVER_REST_API_KEY,
  serverURL: process.env.PARSE_SERVER_URL || process.env.SERVER_URL,
  publicServerURL: process.env.PARSE_PUBLIC_SERVER_URL || process.env.SERVER_URL,
  liveQuery: {
    classNames: ['Transactions', 'Alerts', 'Cases', 'Notifications']
  },
  verifyUserEmails: true,
  preventLoginWithUnverifiedEmail: false,
  emailVerifyTokenValidityDuration: 2 * 60 * 60, // 2 hours
  accountLockout: {
    duration: 5 * 60 * 60, // 5 hours
    threshold: 3,
    unlockOnPasswordReset: true
  },
  passwordPolicy: {
    validatorRegex: /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.{8,})/,
    validationError: 'Password must be at least 8 characters and contain uppercase, lowercase, and numbers',
    doNotAllowUsername: true,
    maxPasswordAge: 90 * 24 * 60 * 60, // 90 days
    maxPasswordHistory: 5,
    resetTokenValidityDuration: 2 * 60 * 60 // 2 hours
  },
  sessionLength: 3600, // 1 hour
  allowClientClassCreation: false,
  allowExpiredAuthDataToken: false,
  revokeSessionOnPasswordReset: true,
  encodeParseObjectInCloudFunction: true,
  directAccess: false,
  enforcePrivateUsers: true,
  enableAnonymousUsers: false,
  preserveFileName: true,
  fileUpload: {
    enableForPublic: true,
    enableForAuthenticatedUser: true,
    enableForAnonymousUser: false,
    filesController: undefined
  },
  idempotencyOptions: {
    paths: ['*.get', 'functions/*'],
    ttl: 300
  }
});

// Serve the Parse API on the /parse URL prefix
app.use('/parse', api);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    environment: process.env.NODE_ENV
  });
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    name: 'SentriAI Backend',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      parse: '/parse',
      health: '/health',
      dashboard: '/parse/dashboard'
    }
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(err.status || 500).json({
    error: {
      message: err.message,
      code: err.code || 'INTERNAL_SERVER_ERROR'
    },
    timestamp: new Date()
  });
});

// Start the server
const PORT = process.env.PORT || 1337;
const server = app.listen(PORT, () => {
  console.log(`
  ╔═══════════════════════════════════════╗
  ║     SentriAI Backend Server Started      ║
  ╠═══════════════════════════════════════╣
  ║  Server URL: http://localhost:${PORT}      ║
  ║  Parse API:  http://localhost:${PORT}/parse  ║
  ║  Dashboard:  http://localhost:${PORT}/parse/dashboard  ║
  ║  Environment: ${process.env.NODE_ENV || 'development'}              ║
  ╚═══════════════════════════════════════╝
  `);
});

// Handle graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  server.close(() => {
    console.log('HTTP server closed');
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received: closing HTTP server');
  server.close(() => {
    console.log('HTTP server closed');
  });
});

module.exports = app;
