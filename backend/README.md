# SentriAI Backend - Guide de Déploiement Back4App

## 📋 Table des Matières

- [Introduction](#introduction)
- [Prérequis](#prérequis)
- [Installation](#installation)
- [Configuration](#configuration)
- [Déploiement sur Back4App](#déploiement-sur-back4app)
- [Configuration des Classes de Données](#configuration-des-classes-de-données)
- [Tests](#tests)
- [Monitoring](#monitoring)
- [Dépannage](#dépannage)

## 🎯 Introduction

Ce backend fait partie de la plateforme **SentriAI**, une solution complète de conformité AML/KYC de niveau entreprise. Il est conçu pour être déployé facilement sur **Back4App**, une plateforme cloud qui supporte Parse Server nativement.

## 📦 Prérequis

- Node.js >= 16.0.0
- npm >= 8.0.0
- Compte Back4App (https://back4app.com)
- Compte MongoDB Atlas (https://www.mongodb.com/cloud/atlas)

## 🔧 Installation

### 1. Cloner le repository

```bash
git clone https://github.com/yourusername/SentriAI.git
cd SentriAI/backend
```

### 2. Installer les dépendances

```bash
npm install
```

### 3. Configurer les variables d'environnement

```bash
cp .env.example .env
```

Éditez le fichier `.env` avec vos valeurs :

```env
PARSE_APP_ID=your-parse-app-id
PARSE_MASTER_KEY=your-parse-master-key
PARSE_JAVASCRIPT_KEY=your-parse-javascript-key
PARSE_REST_API_KEY=your-parse-rest-api-key
DATABASE_URI=mongodb://your-database-connection-string
```

## ⚙️ Configuration

### 1. Créer un compte Back4App

1. Allez sur https://back4app.com
2. Cliquez sur "Sign Up"
3. Remplissez le formulaire d\'inscription
4. Vérifiez votre adresse email

### 2. Créer une nouvelle application

1. Connectez-vous à votre compte Back4App
2. Cliquez sur "Create a new app"
3. Donnez un nom à votre application (ex: "SentriAI")
4. Sélectionnez la région (ex: "US East")
5. Cliquez sur "Create"

### 3. Obtenir les identifiants de l\'application

1. Sélectionnez votre application
2. Cliquez sur "Server Settings"
3. Copiez les valeurs suivantes :
   - App ID
   - Master Key
   - JavaScript Key
   - REST API Key
   - Server URL

### 4. Configurer MongoDB Atlas

1. Créez un compte sur MongoDB Atlas
2. Créez un nouveau cluster
3. Créez une base de données nommée "SentriAI"
4. Créez un utilisateur de base de données
5. Obtenez la chaîne de connexion MongoDB
6. Configurez l\'accès réseau (whitelist IP 0.0.0.0/0)

## 🚀 Déploiement sur Back4App

### Étape 1: Initialiser le projet Parse

```bash
npm install -g parse-cli
parse login
```

### Étape 2: Configurer l\'application

```bash
cd backend
parse configure
```

Entrez les identifiants de votre application Back4App :
- Application ID
- Master Key
- Server URL

### Étape 3: Déployer le code cloud

```bash
parse deploy
```

Cette commande va :
- Téléverser tous les fichiers du dossier `cloud/`
- Enregistrer toutes les Cloud Functions
- Configurer les Cloud Triggers

### Étape 4: Vérifier le déploiement

1. Connectez-vous à votre tableau de bord Back4App
2. Sélectionnez votre application
3. Cliquez sur "Cloud Functions"
4. Vérifiez que toutes les fonctions sont listées

## 📊 Configuration des Classes de Données

### Classes Principales

1. **User** - Utilisateurs du système
2. **Transaction** - Transactions financières
3. **Alert** - Alertes AML
4. **Case** - Cas d\'investigation
5. **KYCVerification** - Vérifications KYC
6. **ComplianceReport** - Rapports de conformité
7. **AuditLog** - Logs d\'audit

### Classes de Configuration

8. **FrontendConfig** - Configuration frontend
9. **Theme** - Thèmes de l\'interface
10. **FrontendComponent** - Composants frontend
11. **UIComponent** - Composants UI
12. **FeatureFlag** - Flags de fonctionnalités

### Classes de Sécurité

13. **Role** - Rôles utilisateurs
14. **Permission** - Permissions système
15. **UserPermission** - Permissions utilisateur
16. **Session** - Sessions utilisateur

### Créer les classes via Back4App Dashboard

1. Connectez-vous à Back4App
2. Sélectionnez votre application
3. Cliquez sur "Core"
4. Cliquez sur "Browse Data"
5. Cliquez sur "Create a class"
6. Sélectionnez ou créez le nom de la classe
7. Ajoutez les colonnes nécessaires

### Exemple de configuration pour la classe Transaction

```json
{
  "className": "Transaction",
  "fields": [
    {
      "name": "userId",
      "type": "Pointer",
      "targetClass": "_User"
    },
    {
      "name": "amount",
      "type": "Number"
    },
    {
      "name": "currency",
      "type": "String"
    },
    {
      "name": "status",
      "type": "String"
    },
    {
      "name": "amlRiskScore",
      "type": "Number"
    },
    {
      "name": "description",
      "type": "String"
    },
    {
      "name": "category",
      "type": "String"
    }
  ]
}
```

## 🧪 Tests

### Exécuter les tests unitaires

```bash
npm test
```

### Exécuter les tests avec couverture de code

```bash
npm run test:coverage
```

### Exécuter les tests d\'intégration

```bash
npm run test:integration
```

### Tester les Cloud Functions

Via le tableau de bord Back4App :
1. Connectez-vous à Back4App
2. Sélectionnez votre application
3. Cliquez sur "Cloud Functions"
4. Sélectionnez une fonction
5. Cliquez sur "Run"
6. Entrez les paramètres
7. Cliquez sur "Send"

## 📈 Monitoring

### Via le tableau de bord Back4App

1. **Server Stats** - Statistiques du serveur
   - Requêtes par seconde
   - Temps de réponse moyen
   - Utilisation CPU/RAM

2. **Database Stats** - Statistiques de base de données
   - Nombre d\'objets par classe
   - Taille de la base de données
   - Opérations de base de données

3. **Logs** - Logs du serveur
   - Logs d\'erreur
   - Logs d\'information
   - Logs de debug

### Via les Cloud Functions

```javascript
// Obtenir la santé du système
const health = await Parse.Cloud.run('getSystemHealth');

// Obtenir les métriques de performance
const metrics = await Parse.Cloud.run('getPerformanceMetrics');

// Obtenir les alertes système
const alerts = await Parse.Cloud.run('getSystemAlerts');
```

## 🔧 Dépannage

### Problème: Erreur de connexion à la base de données

**Solution :**
1. Vérifiez que la chaîne de connexion MongoDB est correcte
2. Vérifiez que l\'IP du serveur Back4App est dans la whitelist MongoDB
3. Vérifiez que l\'utilisateur de base de données a les permissions nécessaires

### Problème: Cloud Functions non trouvées

**Solution :**
1. Vérifiez que le déploiement a réussi
2. Vérifiez que le fichier `cloud/index.js` existe
3. Redéployez avec `parse deploy`

### Problème: Erreur CORS

**Solution :**
1. Vérifiez que l\'URL du frontend est configurée dans Back4App
2. Vérifiez que les en-têtes CORS sont corrects
3. Vérifiez que les méthodes HTTP autorisées incluent celles utilisées

### Problème: Temps de réponse élevé

**Solution :**
1. Vérifiez les métriques de performance dans le tableau de bord
2. Optimisez les requêtes de base de données
3. Utilisez le cache pour les données fréquemment accédées
4. Augmentez les ressources de l\'application Back4App

## 📞 Support

Pour plus d\'aide :
- Documentation Back4App: https://www.back4app.com/docs
- Documentation Parse Server: https://parseplatform.org/parse-server/guide/
- Communauté Back4App: https://www.back4app.com/community

## 📄 Licence

MIT License - voir le fichier LICENSE pour les détails
