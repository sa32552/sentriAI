import 'use client';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Shield, Activity, AlertTriangle, LogOut, Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { 
  TotalAmountCard, 
  TransactionCountCard, 
  BlockedTransactionsCard, 
  FlaggedTransactionsCard 
} from '@/components/dashboard/StatsCard';
import { TransactionCard } from '@/components/dashboard/TransactionCard';
import { AlertCard } from '@/components/dashboard/AlertCard';
import { AutoBlockToggle } from '@/components/dashboard/AutoBlockToggle';
import { getTransactionStats, getTransactions, getAlerts } from '@/lib/api';
import { logout } from '@/lib/parse';
import { TransactionStats } from '@/types/transaction';
import { Alert } from '@/types/alert';
import { Transaction } from '@/types/transaction';

export default function DashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<TransactionStats | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [autoBlockEnabled, setAutoBlockEnabled] = useState(false);
  const [riskThreshold, setRiskThreshold] = useState(70);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [statsData, transactionsData, alertsData] = await Promise.all([
        getTransactionStats(),
        getTransactions(5),
        getAlerts({ isResolved: false }, 5),
      ]);
      setStats(statsData);
      setTransactions(transactionsData);
      setAlerts(alertsData);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  const handleBlockTransaction = async (id: string) => {
    try {
      await fetch('/api/transactions/block', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactionId: id }),
      });
      fetchData();
    } catch (error) {
      console.error('Error blocking transaction:', error);
    }
  };

  const handleResolveAlert = async (id: string) => {
    try {
      await fetch('/api/alerts/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alertId: id }),
      });
      fetchData();
    } catch (error) {
      console.error('Error resolving alert:', error);
    }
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
      {/* Sidebar */}
      <div className={`${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:inset-0`}>
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center gap-2 p-6 border-b border-gray-200">
            <Shield className="h-8 w-8 text-primary-600" />
            <span className="text-xl font-bold text-gray-900">SentriAI</span>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-2">
            <a href="/dashboard" className="flex items-center gap-3 px-4 py-3 text-gray-700 bg-primary-50 rounded-lg">
              <Activity className="h-5 w-5" />
              <span className="font-medium">Dashboard</span>
            </a>
            <a href="/dashboard/transactions" className="flex items-center gap-3 px-4 py-3 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
              <Activity className="h-5 w-5" />
              <span className="font-medium">Transactions</span>
            </a>
            <a href="/dashboard/alerts" className="flex items-center gap-3 px-4 py-3 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
              <AlertTriangle className="h-5 w-5" />
              <span className="font-medium">Alertes</span>
            </a>
            <a href="/dashboard/settings" className="flex items-center gap-3 px-4 py-3 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
              <Shield className="h-5 w-5" />
              <span className="font-medium">Paramètres</span>
            </a>
          </nav>

          {/* User Actions */}
          <div className="p-4 border-t border-gray-200">
            <Button
              variant="ghost"
              onClick={handleLogout}
              className="w-full justify-start"
            >
              <LogOut className="h-5 w-5 mr-3" />
              Déconnexion
            </Button>
          </div>
        </div>
      </div>

      {/* Mobile menu button */}
      <button
        onClick={() => setSidebarOpen(!sidebarOpen)}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-white rounded-lg shadow-md"
      >
        {sidebarOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
      </button>

      {/* Main Content */}
      <div className="lg:ml-64">
        <div className="p-6 lg:p-8">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              Tableau de bord
            </h1>
            <p className="text-gray-600">
              Vue d'ensemble de votre activité et des alertes de sécurité
            </p>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {stats && (
              <>
                <TotalAmountCard value={stats.totalAmount} />
                <TransactionCountCard value={stats.totalTransactions} />
                <BlockedTransactionsCard value={stats.blockedTransactions} />
                <FlaggedTransactionsCard value={stats.flaggedTransactions} />
              </>
            )}
          </div>

          {/* Auto Block Toggle */}
          <div className="mb-8">
            <AutoBlockToggle
              enabled={autoBlockEnabled}
              riskThreshold={riskThreshold}
              onToggle={(enabled, threshold) => {
                setAutoBlockEnabled(enabled);
                setRiskThreshold(threshold);
              }}
            />
          </div>

          {/* Recent Transactions */}
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">
              Transactions récentes
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {transactions.map((transaction) => (
                <TransactionCard
                  key={transaction.id}
                  transaction={transaction}
                  onBlock={handleBlockTransaction}
                  onViewDetails={(id) => router.push(`/dashboard/transactions/${id}`)}
                />
              ))}
            </div>
          </div>

          {/* Recent Alerts */}
          <div>
            <h2 className="text-2xl font-bold text-gray-900 mb-4">
              Alertes récentes
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {alerts.map((alert) => (
                <AlertCard
                  key={alert.id}
                  alert={alert}
                  onResolve={handleResolveAlert}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
