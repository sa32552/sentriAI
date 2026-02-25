import React, { useState } from 'react';
import { Shield, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

interface AutoBlockToggleProps {
  enabled: boolean;
  riskThreshold: number;
  onToggle: (enabled: boolean, threshold: number) => void;
}

export const AutoBlockToggle: React.FC<AutoBlockToggleProps> = ({
  enabled,
  riskThreshold,
  onToggle,
}) => {
  const [showModal, setShowModal] = useState(false);
  const [tempThreshold, setTempThreshold] = useState(riskThreshold);

  const handleSave = () => {
    onToggle(!enabled, tempThreshold);
    setShowModal(false);
  };

  return (
    <>
      <div className="flex items-center justify-between p-4 bg-white rounded-lg border border-gray-200">
        <div className="flex items-center gap-3">
          {enabled ? (
            <ShieldAlert className="h-6 w-6 text-danger-600" />
          ) : (
            <Shield className="h-6 w-6 text-gray-400" />
          )}
          <div>
            <h3 className="font-semibold text-gray-900">Blocage Automatique</h3>
            <p className="text-sm text-gray-600">
              {enabled 
                ? `Activé (Seuil: ${riskThreshold}%)` 
                : 'Désactivé'}
            </p>
          </div>
        </div>
        <Button
          variant={enabled ? 'danger' : 'secondary'}
          onClick={() => setShowModal(true)}
        >
          {enabled ? 'Désactiver' : 'Activer'}
        </Button>
      </div>

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="Configuration du Blocage Automatique"
        size="md"
      >
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Seuil de risque ({tempThreshold}%)
            </label>
            <input
              type="range"
              min="0"
              max="100"
              value={tempThreshold}
              onChange={(e) => setTempThreshold(Number(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>0%</span>
              <span>25%</span>
              <span>50%</span>
              <span>75%</span>
              <span>100%</span>
            </div>
          </div>

          <div className="bg-warning-50 border border-warning-200 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <ShieldAlert className="h-5 w-5 text-warning-600 flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="font-medium text-warning-800 mb-1">
                  Attention
                </h4>
                <p className="text-sm text-warning-700">
                  Les transactions avec un score de risque supérieur à {tempThreshold}% seront automatiquement bloquées.
                  Assurez-vous que ce seuil est approprié pour votre activité.
                </p>
              </div>
            </div>
          </div>

          <div className="flex gap-3">
            <Button
              variant="secondary"
              onClick={() => setShowModal(false)}
              className="flex-1"
            >
              Annuler
            </Button>
            <Button
              variant={enabled ? 'danger' : 'success'}
              onClick={handleSave}
              className="flex-1"
            >
              {enabled ? 'Désactiver' : 'Activer'}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
};
