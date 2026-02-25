// SentriAI Cloud Functions Entry Point
// This file serves as the main entry point for all cloud functions

// Import all cloud function modules
const aml = require('./aml');
const kyc = require('./kyc');
const compliance = require('./compliance');
const reporting = require('./reporting');
const auth = require('./auth');
const auditLogging = require('./auditLogging');

const realTimeMonitoring = require('./realTimeMonitoring');
const caseManagement = require('./caseManagement');
const predictiveAnalytics = require('./predictiveAnalytics');
const ruleManagement = require('./ruleManagement');
const security = require('./security');
const monitoring = require('./monitoring');
const backup = require('./backup');
const scalability = require('./scalability');
const systemSecurity = require('./systemSecurity');

const apiIntegration = require('./apiIntegration');
const sanctionsDatabase = require('./sanctionsDatabase');
const pepDatabase = require('./pepDatabase');
const identityVerification = require('./identityVerification');
const countryRiskAnalysis = require('./countryRiskAnalysis');

const advancedUserManagement = require('./advancedUserManagement');
const permissions = require('./permissions');
const sessionManagement = require('./sessionManagement');
const advancedNotifications = require('./advancedNotifications');
const systemAlerts = require('./systemAlerts');
const performanceMonitoring = require('./performanceMonitoring');
const advancedReporting = require('./advancedReporting');
const workflowManagement = require('./workflowManagement');
const externalIntegrations = require('./externalIntegrations');
const externalAPI = require('./externalAPI');
const webhookManagement = require('./webhookManagement');
const scheduledTasks = require('./scheduledTasks');
const systemEvents = require('./systemEvents');
const systemUpdates = require('./systemUpdates');
const systemUtilities = require('./systemUtilities');

const technicalDocumentation = require('./technicalDocumentation');
const userDocumentation = require('./userDocumentation');
const regulatoryDocumentation = require('./regulatoryDocumentation');
const bestPractices = require('./bestPractices');
const systemConfiguration = require('./systemConfiguration');

const dataEncryption = require('./dataEncryption');
const frontendReporting = require('./frontendReporting');
const frontendComponents = require('./frontendComponents');
const frontendThemes = require('./frontendThemes');
const frontendUpdates = require('./frontendUpdates');
const frontendConfig = require('./frontendConfig');
const frontendUtilities = require('./frontendUtilities');
const frontendAPI = require('./frontendAPI');
const frontendUIComponents = require('./frontendUIComponents');
const frontendUtils = require('./frontendUtils');
const frontendNavigation = require('./frontendNavigation');
const frontendForms = require('./frontendForms');
const frontendTables = require('./frontendTables');
const frontendCharts = require('./frontendCharts');

// Initialize Parse Server
Parse.initialize(config.parse);

// Register all cloud functions from modules
// AML/KYC Modules
Parse.Cloud.define('performAMLCheck', aml.performAMLCheck);
Parse.Cloud.define('getAMLReport', aml.getAMLReport);
Parse.Cloud.define('performKYCVerification', kyc.performKYCVerification);
Parse.Cloud.define('getKYCReport', kyc.getKYCReport);
Parse.Cloud.define('performComplianceCheck', compliance.performComplianceCheck);
Parse.Cloud.define('getComplianceReport', compliance.getComplianceReport);
Parse.Cloud.define('generateRegulatoryReport', reporting.generateRegulatoryReport);
Parse.Cloud.define('authenticateUser', auth.authenticateUser);
Parse.Cloud.define('registerUser', auth.registerUser);
Parse.Cloud.define('resetPassword', auth.resetPassword);
Parse.Cloud.define('createAuditLog', auditLogging.createAuditLog);

// Advanced Modules
Parse.Cloud.define('getRealTimeMetrics', realTimeMonitoring.getRealTimeMetrics);
Parse.Cloud.define('createCase', caseManagement.createCase);
Parse.Cloud.define('generateRiskPrediction', predictiveAnalytics.generateRiskPrediction);
Parse.Cloud.define('createAMLRule', ruleManagement.createAMLRule);
Parse.Cloud.define('configureFirewall', systemSecurity.configureFirewall);
Parse.Cloud.define('getSystemHealth', monitoring.getSystemHealth);
Parse.Cloud.define('createBackup', backup.createBackup);
Parse.Cloud.define('autoScale', scalability.autoScale);

// Integration Modules
Parse.Cloud.define('configureSanctionsDatabase', sanctionsDatabase.configureSanctionsDatabase);
Parse.Cloud.define('configurePEPDatabase', pepDatabase.configurePEPDatabase);
Parse.Cloud.define('performIdentityVerification', identityVerification.performIdentityVerification);
Parse.Cloud.define('getCountryRisk', countryRiskAnalysis.getCountryRisk);

// User Management Modules
Parse.Cloud.define('createAdvancedUser', advancedUserManagement.createAdvancedUser);
Parse.Cloud.define('assignPermissionToUser', permissions.assignPermissionToUser);
Parse.Cloud.define('createSession', sessionManagement.createSession);
Parse.Cloud.define('createSystemAlert', systemAlerts.createSystemAlert);
Parse.Cloud.define('getPerformanceMetrics', performanceMonitoring.getPerformanceMetrics);

// Frontend Modules
Parse.Cloud.define('getDashboardStats', frontendReporting.getDashboardStats);
Parse.Cloud.define('createFrontendComponent', frontendComponents.createFrontendComponent);
Parse.Cloud.define('createTheme', frontendThemes.createTheme);
Parse.Cloud.define('getFrontendConfig', frontendConfig.getFrontendConfig);
Parse.Cloud.define('getFrontendUtils', frontendUtils.getFrontendUtils);
Parse.Cloud.define('getNavigationStructure', frontendNavigation.getNavigationStructure);
Parse.Cloud.define('getFormSchemas', frontendForms.getFormSchemas);
Parse.Cloud.define('getTableConfiguration', frontendTables.getTableConfiguration);
Parse.Cloud.define('getChartConfiguration', frontendCharts.getChartConfiguration);

// Documentation Modules
Parse.Cloud.define('createTechnicalDoc', technicalDocumentation.createTechnicalDoc);
Parse.Cloud.define('createUserDoc', userDocumentation.createUserDoc);
Parse.Cloud.define('createRegulatoryDoc', regulatoryDocumentation.createRegulatoryDoc);
Parse.Cloud.define('createBestPractice', bestPractices.createBestPractice);
Parse.Cloud.define('getSystemConfig', systemConfiguration.getSystemConfig);

// Security Modules
Parse.Cloud.define('encryptSensitiveData', dataEncryption.encryptSensitiveData);
Parse.Cloud.define('configureWAF', systemSecurity.configureWAF);
Parse.Cloud.define('configureDDoSProtection', systemSecurity.configureDDoSProtection);

// External Integration Modules
Parse.Cloud.define('registerExternalIntegration', externalIntegrations.registerExternalIntegration);
Parse.Cloud.define('registerExternalAPI', externalAPI.registerExternalAPI);
Parse.Cloud.define('createWebhook', webhookManagement.createWebhook);
Parse.Cloud.define('createScheduledTask', scheduledTasks.createScheduledTask);

// System Utilities Modules
Parse.Cloud.define('getSystemInfo', systemUtilities.getSystemInfo);
Parse.Cloud.define('clearSystemCache', systemUtilities.clearSystemCache);
Parse.Cloud.define('getSystemLogs', systemUtilities.getSystemLogs);
Parse.Cloud.define('runSystemDiagnostic', systemUtilities.runSystemDiagnostic);

// Export and Import Modules
Parse.Cloud.define('exportSystemConfig', systemConfiguration.exportSystemConfig);
Parse.Cloud.define('exportAuditLogs', auditLogging.exportAuditLogs);
Parse.Cloud.define('exportSystemEvents', systemEvents.exportSystemEvents);
Parse.Cloud.define('exportFrontendConfig', frontendConfig.exportFrontendConfig);

// Update and Maintenance Modules
Parse.Cloud.define('updateSystemUpdate', systemUpdates.updateSystemUpdate);
Parse.Cloud.define('deploySystemUpdate', systemUpdates.deploySystemUpdate);
Parse.Cloud.define('updateFrontendUpdate', frontendUpdates.updateFrontendUpdate);
Parse.Cloud.define('deployFrontendUpdate', frontendUpdates.deployFrontendUpdate);

// Workflow and Automation Modules
Parse.Cloud.define('createWorkflow', workflowManagement.createWorkflow);
Parse.Cloud.define('executeWorkflow', workflowManagement.executeWorkflow);
Parse.Cloud.define('triggerWebhook', webhookManagement.triggerWebhook);
Parse.Cloud.define('executeScheduledTask', scheduledTasks.executeTask);

// Notification Modules
Parse.Cloud.define('createNotification', advancedNotifications.createNotification);
Parse.Cloud.define('getNotifications', advancedNotifications.getNotifications);
Parse.Cloud.define('markNotificationAsRead', advancedNotifications.markNotificationAsRead);
Parse.Cloud.define('updateNotificationPreferences', advancedNotifications.updateNotificationPreferences);

// API and Data Modules
Parse.Cloud.define('callExternalAPI', externalAPI.callExternalAPI);
Parse.Cloud.define('getExternalAPICallHistory', externalAPI.getExternalAPICallHistory);
Parse.Cloud.define('searchSanctionsDatabase', sanctionsDatabase.searchSanctionsDatabase);
Parse.Cloud.define('searchPEPDatabase', pepDatabase.searchPEPDatabase);

// Frontend UI Modules
Parse.Cloud.define('createUIComponent', frontendUIComponents.createUIComponent);
Parse.Cloud.define('getUIComponents', frontendUIComponents.getUIComponents);
Parse.Cloud.define('getComponentPresets', frontendComponents.getComponentPresets);
Parse.Cloud.define('createComponentBundle', frontendComponents.createComponentBundle);

// Frontend Utility Modules
Parse.Cloud.define('formatCurrency', frontendUtils.formatCurrency);
Parse.Cloud.define('formatDate', frontendUtils.formatDate);
Parse.Cloud.define('getUserProfileData', frontendAPI.getUserProfileData);
Parse.Cloud.define('getSystemStatus', frontendAPI.getSystemStatus);

// Frontend Navigation Modules
Parse.Cloud.define('getNavigationPreferences', frontendNavigation.getNavigationPreferences);
Parse.Cloud.define('updateNavigationPreferences', frontendNavigation.updateNavigationPreferences);
Parse.Cloud.define('getQuickActions', frontendNavigation.getQuickActions);
Parse.Cloud.define('updateUserShortcuts', frontendNavigation.updateUserShortcuts);

// Frontend Form Modules
Parse.Cloud.define('getFormSchemas', frontendForms.getFormSchemas);
Parse.Cloud.define('getFormValidation', frontendForms.getFormValidation);

// Frontend Table Modules
Parse.Cloud.define('getTableConfiguration', frontendTables.getTableConfiguration);
Parse.Cloud.define('updateTableConfiguration', frontendTables.updateTableConfiguration);

// Frontend Chart Modules
Parse.Cloud.define('getChartConfiguration', frontendCharts.getChartConfiguration);
Parse.Cloud.define('getChartData', frontendCharts.getChartData);

// System Configuration Modules
Parse.Cloud.define('getSystemConfig', systemConfiguration.getSystemConfig);
Parse.Cloud.define('updateSystemConfig', systemConfiguration.updateSystemConfig);
Parse.Cloud.define('resetSystemConfig', systemConfiguration.resetSystemConfig);

// Helper function to check user role
async function checkUserRole(user, roleName) {
  try {
    const Role = Parse.Object.extend('Role');
    const roleQuery = new Parse.Query(Role);
    roleQuery.equalTo('name', roleName);
    const role = await roleQuery.first({ useMasterKey: true });

    if (!role) {
      return false;
    }

    const usersRelation = role.getUsers();
    usersRelation.equalTo('objectId', user.id);
    const hasRole = await usersRelation.query().first({ useMasterKey: true });

    return !!hasRole;
  } catch (error) {
    console.error('Error checking user role:', error);
    return false;
  }
}

// Export all modules for external use
module.exports = {
  // AML/KYC Modules
  aml,
  kyc,
  compliance,
  reporting,
  auth,
  auditLogging,

  // Advanced Modules
  realTimeMonitoring,
  caseManagement,
  predictiveAnalytics,
  ruleManagement,
  security,
  monitoring,
  backup,
  scalability,
  systemSecurity,

  // Integration Modules
  apiIntegration,
  sanctionsDatabase,
  pepDatabase,
  identityVerification,
  countryRiskAnalysis,

  // User Management Modules
  advancedUserManagement,
  permissions,
  sessionManagement,
  advancedNotifications,
  systemAlerts,
  performanceMonitoring,
  advancedReporting,
  workflowManagement,
  externalIntegrations,
  externalAPI,
  webhookManagement,
  scheduledTasks,
  systemEvents,
  systemUpdates,
  systemUtilities,

  // Documentation Modules
  technicalDocumentation,
  userDocumentation,
  regulatoryDocumentation,
  bestPractices,
  systemConfiguration,

  // Security Modules
  dataEncryption,

  // Frontend Modules
  frontendReporting,
  frontendComponents,
  frontendThemes,
  frontendUpdates,
  frontendConfig,
  frontendUtilities,
  frontendAPI,
  frontendUIComponents,
  frontendUtils,
  frontendNavigation,
  frontendForms,
  frontendTables,
  frontendCharts
};
