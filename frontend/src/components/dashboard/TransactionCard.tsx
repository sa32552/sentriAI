import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { formatCurrency, formatDate, getRiskColor } from '@/lib/utils';
import { AlertTriangle, CheckCircle, XCircle, Clock } from 'lucide-react';
import { Transaction } from '@/types/transaction';

interface TransactionCardProps {
  transaction: Transaction;
  onBlock?: (id: string) => void;
  onViewDetails?: (id: string) => void;
}

export const TransactionCard: React.FC<TransactionCardProps> = ({
  transaction,
  onBlock,
  onViewDetails,
}) => {
  const statusIcons = {
    pending: <Clock className="h-5 w-5 text-warning-600" />,
    completed: <CheckCircle className="h-5 w-5 text-success-600" />,
    blocked: <XCircle className="h-5 w-5 text-danger-600" />,
    failed: <XCircle className="h-5 w-5 text-gray-600" />,
  };

  const statusLabels = {
    pending: 'En attente',
    completed: 'Complétée',
    blocked: 'Bloquée',
    failed: 'Échouée',
  };

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">{transaction.description}</CardTitle>
          <div className="flex items-center gap-2">
            {statusIcons[transaction.status]}
            <span className="text-sm font-medium text-gray-600">
              {statusLabels[transaction.status]}
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">Montant</span>
            <span className="text-lg font-semibold text-gray-900">
              {formatCurrency(transaction.amount, transaction.currency)}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">Date</span>
            <span className="text-sm text-gray-900">
              {formatDate(transaction.createdAt)}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">Score de risque</span>
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${getRiskColor(transaction.riskScore)}`}>
              {transaction.riskScore}%
            </span>
          </div>

          {transaction.isFraudulent && (
            <div className="flex items-center gap-2 p-3 bg-danger-50 rounded-lg">
              <AlertTriangle className="h-5 w-5 text-danger-600" />
              <span className="text-sm font-medium text-danger-700">
                Transaction suspecte détectée
              </span>
            </div>
          )}

          <div className="flex gap-2 mt-4">
            <button
              onClick={() => onViewDetails?.(transaction.id)}
              className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm font-medium"
            >
              Voir détails
            </button>
            {transaction.status === 'pending' && onBlock && (
              <button
                onClick={() => onBlock(transaction.id)}
                className="flex-1 px-4 py-2 bg-danger-600 text-white rounded-lg hover:bg-danger-700 transition-colors text-sm font-medium"
              >
                Bloquer
              </button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
