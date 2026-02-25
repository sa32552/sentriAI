# Guide de Déploiement Complet - SentriAI sur Vercel

## 📋 Table des Matières

- [Introduction](#introduction)
- [Architecture](#architecture)
- [Prérequis](#prérequis)
- [Étape 1: Configuration du Backend sur Back4App](#étape-1-configuration-du-backend-sur-back4app)
- [Étape 2: Configuration du Frontend et Backend sur Vercel](#étape-2-configuration-du-frontend-et-backend-sur-vercel)
- [Étape 3: Déploiement Complet](#étape-3-déploiement-complet)
- [Étape 4: Tests et Validation](#étape-4-tests-et-validation)
- [Monitoring](#monitoring)
- [Dépannage](#dépannage)

## 🎯 Introduction

Ce guide explique comment déployer l'application SentriAI complète :
- **Frontend (React)** : Déployé sur Vercel
- **Backend (Parse Server)** : Déployé sur Back4App
- **Base de données** : MongoDB (gérée par Back4App)

## 🏗️ Architecture

```
┌─────────────────────────────────────────┐
│         Vercel (Frontend)               │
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

- Compte Vercel (https://vercel.com)
- Compte Back4App (https://back4app.com)
- Node.js >= 16.0.0
- npm >= 8.0.0
- Git (pour le déploiement continu)

## 🚀 Étape 1: Configuration du Backend sur Back4App

### 1.1 Créer un compte Back4App

1. Allez sur https://back4app.com
2. Cliquez sur "Sign Up"
3. Remplissez le formulaire d'inscription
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

Via le Dashboard Back4App :
1. Connectez-vous à Back4App
2. Sélectionnez votre application
3. Cliquez sur "Cloud Code"
4. Copiez le contenu de `backend/cloud/index.js`
5. Collez-le dans l'éditeur Back4App
6. Cliquez sur "Save" ou "Deploy"

### 1.5 Créer les classes de données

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

## 🌐 Étape 2: Configuration du Frontend et Backend sur Vercel

### 2.1 Créer un compte Vercel

1. Allez sur https://vercel.com
2. Cliquez sur "Sign up"
3. Connectez-vous avec GitHub (recommandé)
4. Vérifiez votre adresse email si nécessaire

### 2.2 Installer Vercel CLI

```bash
npm install -g vercel
```

### 2.3 Configurer les variables d'environnement

**Pour le Frontend :**
Ouvrez `frontend/.env.vercel` et modifiez les valeurs :
```env
REACT_APP_PARSE_APP_ID=votre-parse-app-id
REACT_APP_PARSE_SERVER_URL=https://parseapi.back4app.com
REACT_APP_PARSE_JAVASCRIPT_KEY=votre-parse-javascript-key
```

**Pour le Backend :**
Ouvrez `backend/.env.vercel` et modifiez les valeurs :
```env
PARSE_APP_ID=votre-parse-app-id
PARSE_MASTER_KEY=votre-parse-master-key
PARSE_JAVASCRIPT_KEY=votre-parse-javascript-key
PARSE_REST_API_KEY=votre-parse-rest-api-key
PARSE_SERVER_URL=https://parseapi.back4app.com
```

## 🎯 Étape 3: Déploiement Complet

### 3.1 Déploiement via Script

```bash
# Naviguer vers le dossier SentriAI
cd c:\Users\HP\CodeGeeXProjects\SentriAI

# Exécuter le script de déploiement
bash deploy-vercel.sh
```

### 3.2 Déploiement via Vercel CLI

**Déployer le Frontend :**
```bash
cd frontend
vercel login
vercel --prod
```

**Déployer le Backend :**
```bash
cd backend
vercel --prod
```

### 3.3 Déploiement via l'interface web Vercel

**Pour le Frontend :**
1. Connectez-vous à Vercel
2. Cliquez sur "Add New Project"
3. Importez votre repository GitHub
4. Configurez les paramètres :
   - **Framework Preset**: Create React App
   - **Root Directory**: `frontend`
   - **Build Command**: `npm run build`
   - **Output Directory**: `build`
5. Cliquez sur "Deploy"

**Pour le Backend :**
1. Cliquez sur "Add New Project"
2. Importez le même repository
3. Configurez les paramètres :
   - **Framework Preset**: Other
   - **Root Directory**: `backend`
   - **Build Command**: (laisser vide)
   - **Output Directory**: `.`
4. Cliquez sur "Deploy"

### 3.4 Configurer les variables d'environnement sur Vercel

1. Allez dans "Settings" → "Environment Variables"
2. Cliquez sur "Add a variable"
3. Ajoutez les variables pour le frontend et le backend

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

1. Ouvrez votre site Vercel
2. Testez l'authentification
3. Testez les fonctionnalités principales
4. Vérifiez les appels API dans la console du navigateur

## 📊 Monitoring

### Backend (Back4App)

1. **Server Stats**
   - Requêtes par seconde
   - Temps de réponse moyen
   - Utilisation CPU/RAM

2. **Database Stats**
   - Nombre d'objets par classe
   - Taille de la base de données
   - Opérations de base de données

3. **Logs**
   - Logs d'erreur
   - Logs d'information
   - Logs de debug

### Frontend (Vercel)

1. **Analytics**
   - Visiteurs
   - Pages vues
   - Performance

2. **Deployments**
   - Historique des déploiements
   - Durée des builds
   - État des déploiements

3. **Functions**
   - Exécution des fonctions
   - Logs d'exécution
   - Erreurs

## 🔧 Dépannage

### Erreur: "Invalid session token"

**Solution :**
1. Vérifiez que la clé JavaScript est correcte
2. Vérifiez que la session n'a pas expiré
3. Renouvelez la session

### Erreur: "Cloud function not found"

**Solution :**
1. Vérifiez que le déploiement a réussi
2. Vérifiez que le fichier `cloud/index.js` existe
3. Redéployez via le Dashboard Back4App

### Erreur: "CORS error"

**Solution :**
1. Vérifiez que l'URL du frontend est configurée dans Back4App
2. Vérifiez que les en-têtes CORS sont corrects
3. Vérifiez que les méthodes HTTP autorisées incluent celles utilisées

### Erreur: "Build failed on Vercel"

**Solution :**
1. Vérifiez les logs de build dans Vercel
2. Vérifiez que toutes les dépendances sont installées
3. Vérifiez que les scripts de build sont corrects

## 📞 Support

- **Documentation Vercel**: https://vercel.com/docs
- **Documentation Back4App**: https://www.back4app.com/docs
- **Documentation Parse Server**: https://parseplatform.org/parse-server/guide/

## 🎉 Félicitations !

Votre application SentriAI est maintenant déployée sur Vercel + Back4App ! 🚀

### Liens Utiles

- **Frontend**: https://your-app.vercel.app
- **Backend**: https://parseapi.back4app.com
- **Dashboard Vercel**: https://vercel.com/dashboard
- **Dashboard Back4App**: https://dashboard.back4app.com
