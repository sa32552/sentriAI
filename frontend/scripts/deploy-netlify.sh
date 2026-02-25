#!/bin/bash

# Script de déploiement pour SentriAI sur Netlify
# Déploiement complet: Frontend (Netlify) + Backend (Back4App)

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

# Afficher l'en-tête
echo "
╔══════════════════════════════════════════════════════════╗
║  SentriAI - Déploiement Complet (Netlify + Back4App)      ║
╚══════════════════════════════../backend/cloud/index.js
