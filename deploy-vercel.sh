#!/bin/bash

# Script de déploiement pour SentriAI sur Vercel
# Déploiement complet: Frontend + Backend

set -e

echo "
╔══════════════════════════════════════════════════════════╗
║  SentriAI - Déploiement Complet sur Vercel                 ║
╚══════════════════════════════════════════════════════════╝
"

# Vérifier si Vercel CLI est installé
if ! command -v vercel &> /dev/null; then
    echo "Installation de Vercel CLI..."
    npm install -g vercel
fi

# Déployer le frontend
echo "\n📦 Déploiement du Frontend..."
cd frontend
vercel --prod --yes
FRONTEND_URL=$(vercel ls --prod | head -n 1 | awk '{print $2}')
cd ..

# Déployer le backend
echo "\n🔧 Déploiement du Backend..."
cd backend
vercel --prod --yes
BACKEND_URL=$(vercel ls --prod | head -n 1 | awk '{print $2}')
cd ..

# Afficher les URLs
echo "\n✅ Déploiement terminé avec succès !\n"
echo "Frontend: $FRONTEND_URL"
echo "Backend:  $BACKEND_URL"
echo "\nDashboard: https://vercel.com/dashboard"
