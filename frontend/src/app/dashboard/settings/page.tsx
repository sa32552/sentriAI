import 'use client';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Save, Shield, Bell, Lock, User } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { AutoBlockToggle } from '@/components/dashboard/AutoBlockToggle';
import { updateUserSettings } from '@/lib/api';
import { getCurrentUser } from '@/lib/parse';

export default function SettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({
    autoBlockEnabled: false,
    riskThreshold: 70,
    emailAlerts: true,
    pushAlerts: true,
    alertFrequency: 'immediate' as 'immediate' | 'hourly' | 'daily',
  });

  useEffect(() => {
    fetchUserSettings();
  }, []);

  const fetchUserSettings = async () => {
    try {
      setLoading(true);
      const user = getCurrentUser();
      if (user) {
        setSettings({
          autoBlockEnabled: user.get('autoBlockEnabled') || false,
          riskThreshold: user.get('riskThreshold') || 70,
          emailAlerts: user.get('emailAlerts') !== false,
          pushAlerts: user.get('pushAlerts') !== false,
          alertFrequency: user.get('alertFrequency') || 'immediate',
        });
      }
    } catch (error) {
      console.error('Error fetching user settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      await updateUserSettings(settings);
      // Show success message
      alert('Paramètres sauvegardés avec succès');
    } catch (error) {
      console.error('Error saving settings:', error);
      alert('Erreur lors de la sauvegarde des paramètres');
    } finally {
      setSaving(false);
    }
  };

  const handleAutoBlockToggle = (enabled: boolean, threshold: number) => {
    setSettings(prev => ({
      ...prev,
      autoBlockEnabled: enabled,
      riskThreshold: threshold,
    }));
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                onClick={() => router.back()}
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <h1 className="text-2xl font-bold text-gray-900">
                Paramètres
              </h1>
            </div>
            <Button
              onClick={handleSave}
              loading={saving}
            >
              <Save className="h-5 w-5 mr-2" />
              Sauvegarder
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-6">
          {/* Security Settings */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-primary-600" />
                <CardTitle>Sécurité</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <AutoBlockToggle
                enabled={settings.autoBlockEnabled}
                riskThreshold={settings.riskThreshold}
                onToggle={handleAutoBlockToggle}
              />
            </CardContent>
          </Card>

          {/* Alert Settings */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-primary-600" />
                <CardTitle>Alertes</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-medium text-gray-900">Alertes email</h3>
                  <p className="text-sm text-gray-600">
                    Recevoir les alertes par email
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.emailAlerts}
                    onChange={(e) => setSettings(prev => ({ ...prev, emailAlerts: e.target.checked }))}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
                </label>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-medium text-gray-900">Notifications push</h3>
                  <p className="text-sm text-gray-600">
                    Recevoir les alertes en temps réel
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.pushAlerts}
                    onChange={(e) => setSettings(prev => ({ ...prev, pushAlerts: e.target.checked }))}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
                </label>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Fréquence des alertes
                </label>
                <select
                  value={settings.alertFrequency}
                  onChange={(e) => setSettings(prev => ({ ...prev, alertFrequency: e.target.value as any }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                >
                  <option value="immediate">Immédiat</option>
                  <option value="hourly">Horaire</option>
                  <option value="daily">Quotidien</option>
                </select>
              </div>
            </CardContent>
          </Card>

          {/* Account Settings */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <User className="h-5 w-5 text-primary-600" />
                <CardTitle>Compte</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Email
                </label>
                <input
                  type="email"
                  value={getCurrentUser()?.getEmail() || ''}
                  disabled
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Nom d'utilisateur
                </label>
                <input
                  type="text"
                  value={getCurrentUser()?.getUsername() || ''}
                  disabled
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-600"
                />
              </div>

              <Button variant="secondary">
                <Lock className="h-5 w-5 mr-2" />
                Changer le mot de passe
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
