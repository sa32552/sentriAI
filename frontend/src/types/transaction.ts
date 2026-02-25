import Parse from 'parse';

export interface Transaction {
  id: string;
  amount: number;
  currency: string;
  description: string;
  status: 'pending' | 'completed' | 'blocked' | 'failed';
  riskScore: number; // 0-100, higher = more risky
  isFraudulent: boolean;
  source: 'stripe' | 'manual' | 'import';
  stripeTransactionId?: string;
  merchantId?: string;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
  metadata?: Record<string, any>;
}

export interface TransactionInput {
  amount: number;
  currency: string;
  description: string;
  source: 'stripe' | 'manual' | 'import';
  stripeTransactionId?: string;
  merchantId?: string;
  metadata?: Record<string, any>;
}

export interface TransactionStats {
  totalAmount: number;
  totalTransactions: number;
  blockedTransactions: number;
  flaggedTransactions: number;
  averageRiskScore: number;
}
