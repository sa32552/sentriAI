import Parse, { Transaction, Alert } from './parse';
import { TransactionInput, TransactionStats } from '../types/transaction';
import { AlertFilter } from '../types/alert';

// Transaction API
export const createTransaction = async (data: TransactionInput) => {
  try {
    const transaction = new Transaction();
    transaction.set('amount', data.amount);
    transaction.set('currency', data.currency);
    transaction.set('description', data.description);
    transaction.set('status', 'pending');
    transaction.set('riskScore', 0);
    transaction.set('isFraudulent', false);
    transaction.set('source', data.source);
    if (data.stripeTransactionId) {
      transaction.set('stripeTransactionId', data.stripeTransactionId);
    }
    if (data.merchantId) {
      transaction.set('merchantId', data.merchantId);
    }
    if (data.metadata) {
      transaction.set('metadata', data.metadata);
    }

    const savedTransaction = await transaction.save();
    return savedTransaction.toJSON();
  } catch (error) {
    console.error('Create transaction error:', error);
    throw error;
  }
};

export const getTransactions = async (limit: number = 50, skip: number = 0) => {
  try {
    const query = new Parse.Query(Transaction);
    query.descending('createdAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find();
    return results.map(t => t.toJSON());
  } catch (error) {
    console.error('Get transactions error:', error);
    throw error;
  }
};

export const getTransactionStats = async (): Promise<TransactionStats> => {
  try {
    const query = new Parse.Query(Transaction);
    const results = await query.find();

    const totalAmount = results.reduce((sum, t) => sum + (t.get('amount') || 0), 0);
    const blockedTransactions = results.filter(t => t.get('status') === 'blocked').length;
    const flaggedTransactions = results.filter(t => t.get('isFraudulent')).length;
    const totalRiskScore = results.reduce((sum, t) => sum + (t.get('riskScore') || 0), 0);

    return {
      totalAmount,
      totalTransactions: results.length,
      blockedTransactions,
      flaggedTransactions,
      averageRiskScore: results.length > 0 ? totalRiskScore / results.length : 0,
    };
  } catch (error) {
    console.error('Get transaction stats error:', error);
    throw error;
  }
};

// Alert API
export const getAlerts = async (filter?: AlertFilter, limit: number = 50, skip: number = 0) => {
  try {
    const query = new Parse.Query(Alert);
    query.descending('createdAt');
    query.limit(limit);
    query.skip(skip);

    if (filter?.type) {
      query.equalTo('type', filter.type);
    }
    if (filter?.severity) {
      query.equalTo('severity', filter.severity);
    }
    if (filter?.isResolved !== undefined) {
      query.equalTo('isResolved', filter.isResolved);
    }
    if (filter?.startDate) {
      query.greaterThanOrEqualTo('createdAt', filter.startDate);
    }
    if (filter?.endDate) {
      query.lessThanOrEqualTo('createdAt', filter.endDate);
    }

    const results = await query.find();
    return results.map(a => a.toJSON());
  } catch (error) {
    console.error('Get alerts error:', error);
    throw error;
  }
};

export const resolveAlert = async (alertId: string) => {
  try {
    const query = new Parse.Query(Alert);
    const alert = await query.get(alertId);
    alert.set('isResolved', true);
    alert.set('resolvedAt', new Date());
    alert.set('resolvedBy', Parse.User.current()?.id);
    await alert.save();
    return alert.toJSON();
  } catch (error) {
    console.error('Resolve alert error:', error);
    throw error;
  }
};

// Cloud Functions
export const analyzeTransaction = async (transactionId: string) => {
  try {
    const result = await Parse.Cloud.run('analyzeTransaction', { transactionId });
    return result;
  } catch (error) {
    console.error('Analyze transaction error:', error);
    throw error;
  }
};

export const blockTransaction = async (transactionId: string) => {
  try {
    const result = await Parse.Cloud.run('blockTransaction', { transactionId });
    return result;
  } catch (error) {
    console.error('Block transaction error:', error);
    throw error;
  }
};

export const updateUserSettings = async (settings: any) => {
  try {
    const user = Parse.User.current();
    if (!user) throw new Error('User not authenticated');

    Object.keys(settings).forEach(key => {
      user.set(key, settings[key]);
    });

    await user.save();
    return user.toJSON();
  } catch (error) {
    console.error('Update user settings error:', error);
    throw error;
  }
};
