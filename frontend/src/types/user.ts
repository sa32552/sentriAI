import Parse from 'parse';

export interface User {
  id: string;
  email: string;
  username: string;
  firstName?: string;
  lastName?: string;
  role: 'admin' | 'analyst' | 'viewer';
  company?: string;
  autoBlockEnabled: boolean;
  riskThreshold: number; // 0-100
  createdAt: Date;
  updatedAt: Date;
}

export interface UserSettings {
  autoBlockEnabled: boolean;
  riskThreshold: number;
  emailAlerts: boolean;
  pushAlerts: boolean;
  alertFrequency: 'immediate' | 'hourly' | 'daily';
}

export interface UserInput {
  email: string;
  password: string;
  username: string;
  firstName?: string;
  lastName?: string;
  company?: string;
}
