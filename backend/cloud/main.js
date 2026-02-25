const express = require('express');
const ParseServer = require('parse-server').ParseServer;
const ParseDashboard = require('parse-dashboard');
const path = require('path');

// Initialize Parse Server
const api = new ParseServer({
  databaseURI: process.env.DATABASE_URI || 'mongodb://localhost:27017/sentriai',
  cloud: path.join(__dirname, './cloud'),
  appId: process.env.APP_ID || 'sentriai-app',
  masterKey: process.env.MASTER_KEY || 'your-master-key',
  serverURL: process.env.SERVER_URL || 'http://localhost:1337/parse',
  liveQuery: {
    classNames: ['Transaction', 'Alert', 'AuditLog']
  },
  // Security settings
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
  // Enable client class creation
  allowClientClassCreation: false,
  // Enable email verification
  enableAnonymousUsers: false,
  // Session length (in seconds) - 24 hours
  sessionLength: 86400,
  // Max limit for query results
  maxLimit: 1000,
  // Rate limiting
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
  ]
});

// Initialize Parse Dashboard
const dashboard = new ParseDashboard({
  apps: [
    {
      serverURL: process.env.SERVER_URL || 'http://localhost:1337/parse',
      appId: process.env.APP_ID || 'sentriai-app',
      masterKey: process.env.MASTER_KEY || 'your-master-key',
      appName: 'SentriAI',
      production: process.env.NODE_ENV === 'production',
      iconName: 'SentriAI',
      theme: 'dark',
      graphs: true
    }
  ],
  users: [
    {
      user: process.env.DASHBOARD_USER || 'admin',
      pass: process.env.DASHBOARD_PASS || 'admin123'
    }
  ],
  useEncryptedPasswords: true
}, { allowInsecureHTTP: process.env.NODE_ENV !== 'production' });

// Create Express app
const app = express();

// Serve the Parse API at /parse
app.use('/parse', api);

// Serve the Parse Dashboard at /dashboard
app.use('/dashboard', dashboard);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Start server
const port = process.env.PORT || 1337;
app.listen(port, () => {
  console.log(`SentriAI Backend running on port ${port}`);
  console.log(`Parse Dashboard available at http://localhost:${port}/dashboard`);
});

module.exports = app;
