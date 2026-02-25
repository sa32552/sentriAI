# 🚀 Déploiement Rapide sur Vercel

Ce guide vous permet de déployer votre application SentriAI sur Vercel en quelques minutes.

## 📋 Prérequis

- Compte Vercel (https://vercel.com)
- Compte Back4App (https://back4app.com)
- Node.js >= 16.0.0
- npm >= 8.0.0

## 🎯 Déploiement en 3 étapes

### Étape 1: Configurer Back4App (Backend)

1. **Créer un compte Back4App**
   - Allez sur https://back4app.com
   - Cliquez sur "Sign Up"
   - Vérifiez votre email

2. **Créer une application**
   - Cliquez sur "Create a new app"
   - Nommez-la "SentriAI"
   - Sélectionnez la région
   - Cliquez sur "Create"

3. **Copier les identifiants**
   - Allez dans "Server Settings"
   - Copiez :
     - App ID
     - Master Key
     - JavaScript Key
     - REST API Key
     - Server URL

4. **Déployer le code cloud**
   - Allez dans "Cloud Code"
   - Copiez le contenu de `backend/cloud/index.js`
   - Collez-le dans l'éditeur Back4App
   - Cliquez sur "Save" ou "Deploy"

### Étape 2: Configurer Vercel (Frontend)

1. **Créer un compte Vercel**
   - Allez sur https://vercel.com
   - Cliquez sur "Sign up"
   - Connectez-vous avec GitHub

2. **Installer Vercel CLI**
   ```bash
   npm install -g vercel
   ```

3. **Configurer les variables d'environnement**
   - Ouvrez `frontend/.env.vercel`
   - Remplacez les valeurs avec vos identifiants Back4App

### Étape 3: Déployer

**Option A: Via le script**
```bash
bash deploy-vercel.sh
```

**Option B: Via Vercel CLI**
```bash
cd frontend
vercel login
vercel --prod
```

**Option C: Via l'interface web**
1. Connectez-vous à Vercel
2. Cliquez sur "Add New Project"
3. Importez votre repository GitHub
4. Configurez les paramètres de build
5. Cliquez sur "Deploy"

## ✅ Vérification

1. Ouvrez votre site Vercel
2. Testez l'authentification
3. Testez les fonctionnalités principales

## 📚 Documentation

- Guide complet: `DEPLOYMENT_VERCEL.md`
- Documentation Vercel: https://vercel.com/docs
- Documentation Back4App: https://www.back4app.com/docs

## 🎉 Félicitations !

Votre application SentriAI est maintenant en ligne ! 🚀
