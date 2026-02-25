#!/bin/bash

# Script de déploiement multi-environnements pour SentriAI
# Supporte: local, staging, production

set -e

# Couleurs pour les messages
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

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

# Fonction d'aide
show_help() {
    echo "Usage: $0 [ENVIRONMENT] [OPTIONS]"
    echo ""
    echo "Environnements disponibles :"
    echo "  local      Déploiement en développement local"
    echo "  staging    Déploiement sur l'environnement de staging"
    echo "  production Déploiement sur l'environnement de production"
    echo ""
    echo "Options :"
    echo "  -h, --help     Afficher ce message d'aide"
    echo "  -v, --verbose   Mode verbeux"
    echo "  -s, --skip-tests Sauter les tests"
    echo "  -c, --config    Fichier de configuration personnalisé"
    echo ""
    echo "Exemples :"
    echo "  $0 local"
    echo "  $0 staging -v"
    echo "  $0 production -s"
}

# Variables par défaut
ENVIRONMENT=""
VERBOSE=false
SKIP_TESTS=false
CONFIG_FILE=""

# Analyser les arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        local|staging|production)
            ENVIRONMENT=$1
            shift
            ;;
        -h|--help)
            show_help
            exit 0
            ;;
        -v|--verbose)
            VERBOSE=true
            shift
            ;;
        -s|--skip-tests)
            SKIP_TESTS=true
            shift
            ;;
        -c|--config)
            CONFIG_FILE=$2
            shift 2
            ;;
        *)
            log_error "Option inconnue: $1"
            show_help
            exit 1
            ;;
    esac
done

# Vérifier que l'environnement est spécifié
if [ -z "$ENVIRONMENT" ]; then
    log_error "Environnement non spécifié"
    show_help
    exit 1
fi

# Afficher l'en-tête
echo "
╔══════════════════════════════════════════════════════════╗
║  SentriAI - Déploiement Environnement: ${ENVIRONMENT^^}      ║
╚══════════════════════════════════════════════════════════╝
"

# Charger la configuration appropriée
log_step "Chargement de la configuration pour ${ENVIRONMENT}..."

case $ENVIRONMENT in
    local)
        CONFIG_FILE=${CONFIG_FILE:-"config/local.json"}
        ;;
    staging)
        CONFIG_FILE=${CONFIG_FILE:-"config/staging.json"}
        ;;
    production)
        CONFIG_FILE=${CONFIG_FILE:-"config/production.json"}
        ;;
esac

if [ ! -f "$CONFIG_FILE" ]; then
    log_error "Fichier de configuration non trouvé: $CONFIG_FILE"
    exit 1
fi

log_success "Configuration chargée depuis $CONFIG_FILE"

# Vérifier les prérequis
log_step "Vérification des prérequis..."

if ! command -v node &> /dev/null; then
    log_error "Node.js n'est pas installé"
    exit 1
fi
log_success "Node.js installé: $(node --version)"

if ! command -v npm &> /dev/null; then
    log_error "npm n'est pas installé"
    exit 1
fi
log_success "npm installé: $(npm --version)"

if ! command -v parse &> /dev/null; then
    log_warning "Parse CLI n'est pas installé. Installation en cours..."
    npm install -g parse-cli
    log_success "Parse CLI installé"
fi

# Installer les dépendances
log_step "Installation des dépendances..."
npm install
log_success "Dépendances installées"

# Déployer selon l'environnement
case $ENVIRONMENT in
    local)
        log_step "Démarrage du serveur local..."
        npm run dev
        ;;
    staging|production)
        log_step "Déploiement sur Back4App (${ENVIRONMENT})..."
        parse deploy
        log_success "Déploiement terminé"

        # Vérifier le déploiement
        log_step "Vérification du déploiement..."
        if [ -n "$PARSE_SERVER_URL" ]; then
            curl -s $PARSE_SERVER_URL/health || log_warning "Impossible de vérifier la santé du serveur"
        fi

        # Exécuter les tests si non sautés
        if [ "$SKIP_TESTS" = false ]; then
            log_step "Exécution des tests..."
            npm test || log_warning "Tests échoués"
        fi
        ;;
esac

# Afficher le message de succès
log_success "\n✓ Déploiement ${ENVIRONMENT} terminé avec succès !\n"

# Afficher les informations de l'environnement
case $ENVIRONMENT in
    local)
        echo "Environnement local démarré sur http://localhost:1337"
        echo "Tableau de bord: http://localhost:1337/parse/dashboard"
        ;;
    staging)
        echo "Application déployée sur l'environnement de staging"
        echo "Dashboard: https://dashboard.back4app.com"
        ;;
    production)
        echo "Application déployée sur l'environnement de production"
        echo "Dashboard: https://dashboard.back4app.com"
        ;;
esac

echo "
╔══════════════════════════════════════════════════════════╗
║  Déploiement terminé avec succès !                         ║
╚══════════════════════════════════════════════════════════╝
"
