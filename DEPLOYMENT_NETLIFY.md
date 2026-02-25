# Guide de Déploiement Complet - SentriAI sur Netlify + Back4App

## 📋 Table des Matières

- [Introduction](#introduction)
- [Architecture](#architecture)
- [Prérequis](#prérequis)
- [Étape 1: Configuration du Backend sur Back4App](#étape-1-configuration-du-backend-sur-back4app)
- [Étape 2: Configuration du Frontend sur Netlify](#étape-2-configuration-du-frontend-sur-netlify)
- [Étape 3: Déploiement Complet](#étape-3-déploiement-complet)
- [Étape 4: Tests et Validation](#étape-4-tests-et-validation)
- [Monitoring](#monitoring)
- [Dépannage](#dépannage)

## 🎯 Introduction

Ce guide explique comment déployer l\'application SentriAI complète :
- **Frontend (React)** : Déployé sur Netlify
- **Backend (Parse Server)** : Déployé sur Back4App
- **Base de données** : MongoDB (gérée par Back4App)

## 🏗️ Architecture

```
┌─────────────────────────────────────────┐
│         Netlify (Frontend)              │
│  React Application                     │
│  - Static Site                         │
│  - CDN Global                          │
└───────────────┬───────────────────────┘
                │ HTTPS/API
                ▼
┌─────────────────────────────────────────┐
│         Back4App (Backend)             │
│  Parse Server                         │
│  - Cloud Functions                     │
│  - Live Query                          │
└───────────────┬───────────────────────┘
                │ MongoDB
                ▼
┌─────────────────────────────────────────┐
│         MongoDB (Database)              │
│  - Transactions                        │
│  - Alerts                              │
│  - Cases                               │
│  - KYC Verifications                   │
└─────────────────────────────────────────┘
```

## 📦 Prérequis

- Compte Netlify (https://netlify.com)
- Compte Back4App (https://back4app.com)
- Node.js >= 16.0.0
- npm >= 8.0.0
- Git (pour le déploiement continu)

## 🚀 Étape 1: Configuration du Backend sur Back4App

### 1.1 Créer un compte Back4App

1. Allez sur https://back4app.com
2. Cliquez sur "Sign Up"
3. Remplissez le formulaire d\'inscription
4. Vérifiez votre adresse email

### 1.2 Créer une nouvelle application

1. Connectez-vous à Back4App
2. Cliquez sur "Create a new app"
3. Nommez votre application "SentriAI"
4. Sélectionnez la région (ex: "US East")
5. Cliquez sur "Create"

### 1.3 Obtenir les identifiants

1. Sélectionnez votre application
2. Cliquez on "Server Settings"
3. Copiez les valeurs suivantes :
   - **App ID**: `your-parse-app-id`
   - **Master Key**: `your-parse-master-key`
   - **JavaScript Key**: `your-parse-javascript-key`
   - **REST API Key**: `your-parse-rest-api-key`
   - **Server URL**: `https://parseapi.back4app.com`

### 1.4 Déployer le code cloud

```bash
# Naviguer vers le dossier backend
cd backend

# Installer les dépendances
npm install

# Configurer les variables d\'environnement
cp .env.example .env

# Éditer .env avec vos identifiants Back4App
```

Contenu du fichier `.env` :
```env
PARSE_APP_ID=your-parse-app-id
PARSE_MASTER_KEY=your-parse-master-key
PARSE_JAVASCRIPT_KEY=your-parse-javascript-key
PARSE_REST_API_KEY=your-parse-rest-api-key
PARSE_SERVER_URL=https://parseapi.back4app.com
```

```bash
# Installer Parse CLI
npm install -g parse-cli

# Se connecter à Back4App
parse login

# Configurer l\'application
parse configure

# Déployer le code cloud
parse deploy
```

### 1.5 Configurer les classes de données

Via le Dashboard Back4App :
1. Connectez-vous à Back4App
2. Sélectionnez votre application
3. Cliquez sur "Core" → "Browse Data"
4. Cliquez sur "Create a class"
5. Créez les classes suivantes :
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

## 🌐 Étape 2: Configuration du Frontend sur Netlify

### 2.1 Créer un compte Netlify

1. Allez sur https://netlify.com
2. Cliquez sur "Sign up"
3. Remplissez le formulaire d\'inscription
4. Vérifiez votre adresse email

### 2.2 Créer un nouveau site

1. Connectez-vous à Netlify
2. Cliquez sur "Add new site" → "Import an existing project"
3. Connectez votre repository Git (GitHub, GitLab, Bitbucket)
4. Sélectionnez le repository SentriAI/frontend
5. Configurez les paramètres de build :
   - **Build command**: `npm run build`
   - **Publish directory**: `build`
6. Cliquez sur "Deploy site"

### 2.3 Configurer les variables d\'environnement

1. Allez dans "Site settings" → "Build & deploy" → "Environment"
2. Cliquez sur "Add a variable"
3. Ajoutez les variables suivantes :
   - `REACT_APP_PARSE_APP_ID` : your-parse-app-id
   - `REACT_APP_PARSE_SERVER_URL` : https://parseapi.back4app.com
   - `REACT_APP_PARSE_JAVASCRIPT_KEY` : your-parse-javascript-key

### 2.4 Configurer les redirections

Le fichier `netlify.toml` configure déjà les redirections nécessaires :
- `/api/*` → `https://parseapi.back4app.com/api/*`
- `/parse/*` → `https://parseapi.back4app.com/parse/*`
- `/*` → `/index.html`

## 🎯 Étape 3: Déploiement Complet

### 3.1 Déploiement via Script

```bash
# Naviguer vers le dossier frontend
cd frontend

# Exécuter le script de déploiement
bash deploy-netlify.sh
```

### 3.2 Déploiement via Netlify CLI

```bash
# Installer Netlify CLI
npm install -g netlify-cli

# Se connecter à Netlify
netlify login

# Initialiser le site
netlify init

# Déployer en production
netlify deploy --prod
```

### 3.3 Déploiement via Git

```bash
# Commiter les changements
git add .
git commit -m "Deploy SentriAI to Netlify"
git push origin main
```

Le déploiement sera automatique via les webhooks Git.

## 🧪 Étape 4: Tests et Validation

### 4.1 Test de santé du backend

```bash
curl https://parseapi.back4app.com/health
```

### 4.2 Test des Cloud Functions

Via le Dashboard Back4App :
1. Cliquez sur "Cloud Functions"
2. Sélectionnez une fonction
3. Cliquez sur "Run"
4. Entrez les paramètres
5. Cliquez sur "Send"

### 4.3 Test du frontend

1. Ouvrez votre site Netlify
2. Testez l\'authentification
3. Testez les fonctionnalités principales
4. Vérifiez les appels API dans la console du navigateur

## 📊 Monitoring

### Backend (Back4App)

1. **Server Stats**
   - Requêtes par seconde
   - Temps de réponse moyen
   - Utilisation CPU/RAM

2. **Database Stats**
   - Nombre d\'objets par classe
   - Taille de la base de données
   - Opérations de base de données

3. **Logs**
   - Logs d\'erreur
   - Logs d\'information
   - Logs de debug

### Frontend (Netlify)

1. **Functions**
   - Exécution des fonctions
   - Logs d\'exécution
   - Erreurs

2. **Deploys**
   - Historique des déploiements
   - Durée des builds
   - État des déploiements

3. **Analytics**
   - Visiteurs
   - Pages vues
   - Performance

## 🔧 Dépannage

### Erreur: "Invalid session token"

**Solution :**
1. Vérifiez que la clé JavaScript est correcte
2. Vérifiez que la session n\'a pas expiré
3. Renouvelez la session

### Erreur: "Cloud function not found"

**Solution :**
1. Vérifiez que le déploiement a réussi
2. Vérifiez que le fichier `cloud/index.js` existe
3. Redéployez avec `parse deploy`

### Erreur: "CORS error"

**Solution :**
1. Vérifiez que l\'URL du frontend est configurée dans Back4App
2. Vérifiez que les en-têtes CORS sont corrects
3. Vérifiez que les méthodes HTTP autorisées incluent celles utilisées

### Erreur: "Build failed on Netlify"

**Solution :**
1. Vérifiez les logs de build dans Netlify
2. Vérifiez que toutes les dépendances sont installées
3. Vérifiez que les scripts de build sont corrects

## 📞 Support

- **Documentation Netlify**: https://docs.netlify.com
- **Documentation Back4App**: https://www.back4app.com/docs
- **Documentation Parse Server**: https://parseplatform.org/parse-server/guide/

## 🎉 Félicitations !

Votre application SentriAI est maintenant déployée sur Netlify + Back4App ! 🚀

### Liens Utiles

- **Frontend**: https://your-app.netlify.app
- **Backend**: https://parseapi.back4app.com
- **Dashboard Netlify**: https://app.netlify.com
- **Dashboard Back4App**: https://dashboard.back4app.com
