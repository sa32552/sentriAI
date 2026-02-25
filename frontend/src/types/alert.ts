import Parse from 'parse';

export interface Alert {
  id: string;
  type: 'fraud' | 'anomaly' | 'error' | 'warning';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  transactionId?: string;
  userId: string;
  isResolved: boolean;
  resolvedAt?: Date;
  resolvedBy?: string;
  createdAt: Date;
  metadata?: Record<string, any>;
}

export interface AlertStats {
  totalAlerts: number;
  unresolvedAlerts: number;
  criticalAlerts: number;
  highAlerts: number;
  mediumAlerts: number;
  lowAlerts: number;
}

export type AlertFilter = {
  type?: Alert['type'];
  severity?: Alert['severity'];
  isResolved?: boolean;
  startDate?: Date;
  endDate?: Date;
};
