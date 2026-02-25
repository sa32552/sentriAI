import Parse from 'parse';

// Initialize Parse with your Back4App credentials
Parse.initialize(
  process.env.NEXT_PUBLIC_PARSE_APP_ID || '',
  process.env.NEXT_PUBLIC_PARSE_JS_KEY || ''
);

Parse.serverURL = process.env.NEXT_PUBLIC_PARSE_SERVER_URL || 'https://parseapi.back4app.com';

// Parse Classes
export const Transaction = Parse.Object.extend('Transaction');
export const Alert = Parse.Object.extend('Alert');
export const AuditLog = Parse.Object.extend('AuditLog');

// Helper function to get current user
export const getCurrentUser = () => {
  return Parse.User.current();
};

// Helper function to check if user is authenticated
export const isAuthenticated = () => {
  return !!Parse.User.current();
};

// Helper function to logout
export const logout = async () => {
  try {
    await Parse.User.logOut();
    return true;
  } catch (error) {
    console.error('Logout error:', error);
    return false;
  }
};

// Helper function to create audit log
export const createAuditLog = async (action: string, details: any) => {
  const user = getCurrentUser();
  if (!user) return null;

  try {
    const auditLog = new AuditLog();
    auditLog.set('action', action);
    auditLog.set('details', details);
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    await auditLog.save(null, { useMasterKey: true });
    return auditLog;
  } catch (error) {
    console.error('Audit log error:', error);
    return null;
  }
};

export default Parse;
