#!/bin/bash

# Script de déploiement automatisé pour Back4App
# SentriAI Backend Deployment Script

set -e  # Arrêter le script en cas d'erreur

# Couleurs pour les messages
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Fonctions de log
log_info() {
    echo -e "${BLUE}ℹ${NC} $1"
}

log_success() {
    echo -e "${GREEN}✓${NC} $1"
}

log_error() {
    echo -e "${RED}✗${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

log_step() {
    echo -e "\n${BLUE}▶${NC} $1"
}

# Afficher l'en-tête
echo "
╔══════════════════════════════════════════════════════════╗
║          SentriAI - Déploiement Back4App                   ║
╚══════════════════════════════════════════════════════════╝
"

# Vérifier les prérequis
log_step "Vérification des prérequis..."

# Vérifier Node.js
if ! command -v node &> /dev/null; then
    log_error "Node.js n'est pas installé"
    exit 1
fi
NODE_VERSION=$(node --version)
log_success "Node.js installé: $NODE_VERSION"

# Vérifier npm
if ! command -v npm &> /dev/null; then
    log_error "npm n'est pas installé"
    exit 1
fi
NPM_VERSION=$(npm --version)
log_success "npm installé: $NPM_VERSION"

# Vérifier Parse CLI
if ! command -v parse &> /dev/null; then
    log_warning "Parse CLI n'est pas installé. Installation en cours..."
    npm install -g parse-cli
    log_success "Parse CLI installé avec succès"
else
    PARSE_VERSION=$(parse --version)
    log_success "Parse CLI installé: $PARSE_VERSION"
fi

# Vérifier le fichier .env
if [ ! -f .env ]; then
    log_warning "Fichier .env non trouvé"
    if [ -f .env.example ]; then
        log_info "Création du fichier .env à partir de .env.example..."
        cp .env.example .env
        log_success "Fichier .env créé"
        log_warning "Veuillez configurer le fichier .env avant de continuer"
        read -p "Appuyez sur Entrée pour continuer une fois le fichier .env configuré..."
    else
        log_error "Fichier .env.example non trouvé"
        exit 1
    fi
else
    log_success "Fichier .env trouvé"
fi

# Charger les variables d'environnement
log_step "Chargement des variables d'environnement..."
set -a
source .env
set +a
log_success "Variables d'environnement chargées"

# Installer les dépendances
log_step "Installation des dépendances..."
npm install
log_success "Dépendances installées avec succès"

# Déployer sur Back4App
log_step "Déploiement sur Back4App..."
parse deploy
log_success "Code cloud déployé avec succès"

# Configurer les classes de données
log_step "Configuration des classes de données..."
log_info "Les classes de données doivent être configurées via le Dashboard Back4App"
log_info "Veuillez visiter: https://dashboard.back4app.com"
log_info "Classes à créer :"
echo "
  - Transaction
  - Alert
  - Case
  - KYCVerification
  - ComplianceReport
  - AuditLog
  - FrontendConfig
  - Theme
  - FrontendComponent
  - UIComponent
  - FeatureFlag
  - _Role
  - Permission
  - UserPermission
  - _Session
"

# Vérifier le déploiement
log_step "Vérification du déploiement..."
if [ -n "$PARSE_SERVER_URL" ]; then
    log_info "Test de santé du serveur..."
    curl -s $PARSE_SERVER_URL/health || log_warning "Impossible de vérifier la santé du serveur (normal si premier déploiement)"
fi

# Exécuter les tests
log_step "Exécution des tests..."
if npm run test 2>/dev/null; then
    log_success "Tests unitaires passés"
else
    log_warning "Tests unitaires non disponibles ou échoués"
fi

if npm run test:integration 2>/dev/null; then
    log_success "Tests d'intégration passés"
else
    log_warning "Tests d'intégration non disponibles ou échoués"
fi

# Afficher le message de succès
log_success "\n✓ Déploiement terminé avec succès !\n"
echo "
╔══════════════════════════════════════════════════════════╗
║  Votre application SentriAI est maintenant déployée sur Back4App   ║
║                                                              ║
║  Tableau de bord: https://dashboard.back4app.com          ║
║  Documentation: https://www.back4app.com/docs                  ║
╚══════════════════════════════════════════════════════════╝
"

# Afficher les prochaines étapes
echo "
Prochaines étapes :
  1. Configurer le frontend
  2. Connecter le frontend au backend
  3. Tester l'application complète
  4. Mettre en place le monitoring
  5. Configurer les sauvegardes automatiques

Liens utiles :
  - Dashboard Back4App: https://dashboard.back4app.com
  - API Documentation: https://parseapi.back4app.com/parse/docs
  - Server Health: https://parseapi.back4app.com/health
"
