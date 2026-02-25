import Link from 'next/link';
import { Shield, AlertTriangle, Activity, Lock, Zap, BarChart3 } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Navigation */}
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-2">
              <Shield className="h-8 w-8 text-primary-600" />
              <span className="text-xl font-bold text-gray-900">SentriAI</span>
            </div>
            <div className="flex items-center gap-4">
              <Link href="/login">
                <Button variant="ghost">Se connecter</Button>
              </Link>
              <Link href="/signup">
                <Button>S'inscrire</Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto text-center">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-gray-900 mb-6">
            Protection Intelligente Contre la{' '}
            <span className="text-primary-600">Fraude Financière</span>
          </h1>
          <p className="text-xl text-gray-600 mb-8 max-w-3xl mx-auto">
            Détectez en temps réel les transactions suspectes, comportements anormaux et tentatives de fraude.
            L'IA analyse, comprend et protège votre activité financière.
          </p>
          <div className="flex gap-4 justify-center">
            <Link href="/signup">
              <Button size="lg">Commencer gratuitement</Button>
            </Link>
            <Link href="/login">
              <Button variant="secondary" size="lg">Voir la démo</Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-3xl font-bold text-gray-900 text-center mb-12">
            Fonctionnalités Principales
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="inline-flex p-3 bg-primary-100 rounded-lg mb-4">
                <Activity className="h-8 w-8 text-primary-600" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">
                Détection en Temps Réel
              </h3>
              <p className="text-gray-600">
                Analyse instantanée de chaque transaction pour identifier les risques potentiels.
              </p>
            </div>

            <div className="text-center">
              <div className="inline-flex p-3 bg-warning-100 rounded-lg mb-4">
                <AlertTriangle className="h-8 w-8 text-warning-600" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">
                Alertes Intelligentes
              </h3>
              <p className="text-gray-600">
                Notifications automatiques pour les comportements anormaux et transactions suspectes.
              </p>
            </div>

            <div className="text-center">
              <div className="inline-flex p-3 bg-danger-100 rounded-lg mb-4">
                <Lock className="h-8 w-8 text-danger-600" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">
                Blocage Automatique
              </h3>
              <p className="text-gray-600">
                Protection proactive avec blocage automatique des transactions à haut risque.
              </p>
            </div>

            <div className="text-center">
              <div className="inline-flex p-3 bg-success-100 rounded-lg mb-4">
                <Zap className="h-8 w-8 text-success-600" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">
                IA Adaptative
              </h3>
              <p className="text-gray-600">
                L'IA apprend de vos données pour améliorer continuellement la détection de fraude.
              </p>
            </div>

            <div className="text-center">
              <div className="inline-flex p-3 bg-purple-100 rounded-lg mb-4">
                <BarChart3 className="h-8 w-8 text-purple-600" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">
                Dashboard Analytique
              </h3>
              <p className="text-gray-600">
                Visualisation complète de vos transactions, alertes et tendances de risque.
              </p>
            </div>

            <div className="text-center">
              <div className="inline-flex p-3 bg-blue-100 rounded-lg mb-4">
                <Shield className="h-8 w-8 text-blue-600" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">
                Sécurité Maximale
              </h3>
              <p className="text-gray-600">
                Authentification sécurisée, logs d'audit et protection des données sensibles.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-primary-600">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-bold text-white mb-6">
            Prêt à sécuriser vos transactions ?
          </h2>
          <p className="text-xl text-primary-100 mb-8">
            Rejoignez des centaines d'entreprises qui font confiance à SentriAI pour leur protection anti-fraude.
          </p>
          <Link href="/signup">
            <Button size="lg" variant="secondary">
              Démarrer votre essai gratuit
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto text-center">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Shield className="h-8 w-8 text-primary-400" />
            <span className="text-xl font-bold">SentriAI</span>
          </div>
          <p className="text-gray-400">
            © 2024 SentriAI. Tous droits réservés.
          </p>
        </div>
      </footer>
    </div>
  );
}
