import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { formatCurrency } from '@/lib/utils';
import { 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle, 
  Shield, 
  Activity,
  DollarSign
} from 'lucide-react';

interface StatsCardProps {
  title: string;
  value: string | number;
  change?: number;
  icon?: React.ReactNode;
  type?: 'default' | 'currency' | 'percentage';
  trend?: 'up' | 'down' | 'neutral';
}

export const StatsCard: React.FC<StatsCardProps> = ({
  title,
  value,
  change,
  icon,
  type = 'default',
  trend = 'neutral',
}) => {
  const formatValue = (val: string | number) => {
    if (type === 'currency' && typeof val === 'number') {
      return formatCurrency(val);
    }
    if (type === 'percentage' && typeof val === 'number') {
      return `${val.toFixed(1)}%`;
    }
    return val.toString();
  };

  const trendIcon = trend === 'up' ? (
    <TrendingUp className="h-4 w-4 text-success-600" />
  ) : trend === 'down' ? (
    <TrendingDown className="h-4 w-4 text-danger-600" />
  ) : null;

  const trendColor = trend === 'up' 
    ? 'text-success-600 bg-success-50' 
    : trend === 'down' 
    ? 'text-danger-600 bg-danger-50' 
    : 'text-gray-600 bg-gray-50';

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium text-gray-600">
            {title}
          </CardTitle>
          {icon}
        </div>
      </CardHeader>

      <CardContent>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-gray-900">
            {formatValue(value)}
          </span>
          {change !== undefined && (
            <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${trendColor}`}>
              {trendIcon}
              <span>{Math.abs(change)}%</span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

// Pre-configured stats cards
export const TotalAmountCard: React.FC<{ value: number; change?: number }> = ({ value, change }) => (
  <StatsCard
    title="Montant Total"
    value={value}
    change={change}
    type="currency"
    trend={change ? (change >= 0 ? 'up' : 'down') : 'neutral'}
    icon={<DollarSign className="h-5 w-5 text-primary-600" />}
  />
);

export const TransactionCountCard: React.FC<{ value: number; change?: number }> = ({ value, change }) => (
  <StatsCard
    title="Transactions"
    value={value}
    change={change}
    trend={change ? (change >= 0 ? 'up' : 'down') : 'neutral'}
    icon={<Activity className="h-5 w-5 text-primary-600" />}
  />
);

export const BlockedTransactionsCard: React.FC<{ value: number; change?: number }> = ({ value, change }) => (
  <StatsCard
    title="Transactions Bloquées"
    value={value}
    change={change}
    trend={change ? (change >= 0 ? 'up' : 'down') : 'neutral'}
    icon={<Shield className="h-5 w-5 text-danger-600" />}
  />
);

export const FlaggedTransactionsCard: React.FC<{ value: number; change?: number }> = ({ value, change }) => (
  <StatsCard
    title="Transactions Suspectes"
    value={value}
    change={change}
    trend={change ? (change >= 0 ? 'up' : 'down') : 'neutral'}
    icon={<AlertTriangle className="h-5 w-5 text-warning-600" />}
  />
);
