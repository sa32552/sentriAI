import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { formatDate } from '@/lib/utils';
import { AlertTriangle, Shield, XCircle, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Alert } from '@/types/alert';

interface AlertCardProps {
  alert: Alert;
  onResolve?: (id: string) => void;
}

export const AlertCard: React.FC<AlertCardProps> = ({
  alert,
  onResolve,
}) => {
  const typeIcons = {
    fraud: <AlertTriangle className="h-5 w-5" />,
    anomaly: <AlertCircle className="h-5 w-5" />,
    error: <XCircle className="h-5 w-5" />,
    warning: <Shield className="h-5 w-5" />,
  };

  const typeLabels = {
    fraud: 'Fraude',
    anomaly: 'Anomalie',
    error: 'Erreur',
    warning: 'Avertissement',
  };

  const severityColors = {
    low: 'bg-success-50 border-success-200 text-success-700',
    medium: 'bg-warning-50 border-warning-200 text-warning-700',
    high: 'bg-danger-50 border-danger-200 text-danger-700',
    critical: 'bg-danger-100 border-danger-300 text-danger-800',
  };

  const severityLabels = {
    low: 'Faible',
    medium: 'Moyen',
    high: 'Élevé',
    critical: 'Critique',
  };

  return (
    <Card className={`border-l-4 ${severityColors[alert.severity]}`}>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className={severityColors[alert.severity].split(' ')[0]}>
              {typeIcons[alert.type]}
            </div>
            <div>
              <CardTitle className="text-lg">{alert.title}</CardTitle>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-sm font-medium">
                  {typeLabels[alert.type]}
                </span>
                <span className="text-gray-300">•</span>
                <span className="text-sm font-medium">
                  {severityLabels[alert.severity]}
                </span>
              </div>
            </div>
          </div>
          {alert.isResolved && (
            <div className="flex items-center gap-2 text-success-600">
              <CheckCircle2 className="h-5 w-5" />
              <span className="text-sm font-medium">Résolue</span>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent>
        <div className="space-y-3">
          <p className="text-sm text-gray-700">{alert.description}</p>

          <div className="flex items-center justify-between text-sm text-gray-600">
            <span>Créée le {formatDate(alert.createdAt)}</span>
            {alert.resolvedAt && (
              <span>Résolue le {formatDate(alert.resolvedAt)}</span>
            )}
          </div>

          {!alert.isResolved && onResolve && (
            <button
              onClick={() => onResolve(alert.id)}
              className="w-full mt-4 px-4 py-2 bg-success-600 text-white rounded-lg hover:bg-success-700 transition-colors text-sm font-medium"
            >
              Marquer comme résolue
            </button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
