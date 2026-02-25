# Guide de Déploiement Rapide - SentriAI sur Back4App

## 🚀 Déploiement en 5 Étapes

### Étape 1: Créer un compte Back4App

1. Allez sur https://back4app.com
2. Cliquez sur "Sign Up"
3. Remplissez le formulaire d\'inscription
4. Vérifiez votre adresse email

### Étape 2: Créer une nouvelle application

1. Connectez-vous à Back4App
2. Cliquez sur "Create a new app"
3. Nommez votre application "SentriAI"
4. Sélectionnez la région (ex: "US East")
5. Cliquez sur "Create"

### Étape 3: Obtenir les identifiants

1. Sélectionnez votre application
2. Cliquez sur "Server Settings"
3. Copiez les valeurs suivantes :
   - **App ID**: `your-parse-app-id`
   - **Master Key**: `your-parse-master-key`
   - **JavaScript Key**: `your-parse-javascript-key`
   - **REST API Key**: `your-parse-rest-api-key`
   - **Server URL**: `https://parseapi.back4app.com`

### Étape 4: Configurer le projet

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

### Étape 5: Déployer sur Back4App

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

## 📊 Configuration des Classes de Données

### Via le Dashboard Back4App

1. Connectez-vous à Back4App
2. Sélectionnez votre application
3. Cliquez sur "Core" → "Browse Data"
4. Cliquez sur "Create a class"
5. Créez les classes suivantes :

#### Classes Principales

| Classe | Description |
|--------|-------------|
| Transaction | Transactions financières |
| Alert | Alertes AML |
| Case | Cas d\'investigation |
| KYCVerification | Vérifications KYC |
| ComplianceReport | Rapports de conformité |
| AuditLog | Logs d\'audit |

#### Classes de Configuration

| Classe | Description |
|--------|-------------|
| FrontendConfig | Configuration frontend |
| Theme | Thèmes de l\'interface |
| FrontendComponent | Composants frontend |
| UIComponent | Composants UI |
| FeatureFlag | Flags de fonctionnalités |

#### Classes de Sécurité

| Classe | Description |
|--------|-------------|
| _Role | Rôles utilisateurs |
| Permission | Permissions système |
| UserPermission | Permissions utilisateur |
| _Session | Sessions utilisateur |

### Via Script Automatisé

```bash
# Exécuter le script de déploiement
node scripts/deploy-back4app.js
```

## 🧪 Tester le Déploiement

### Test de Santé du Serveur

```bash
curl https://parseapi.back4app.com/health
```

Réponse attendue :
```json
{
  "status": "healthy",
  "timestamp": "2023-11-15T10:30:00.000Z",
  "uptime": 3600,
  "memory": {
    "rss": 123456789,
    "heapTotal": 98765432,
    "heapUsed": 54321098
  },
  "environment": "production"
}
```

### Test des Cloud Functions

Via le Dashboard Back4App :
1. Cliquez sur "Cloud Functions"
2. Sélectionnez une fonction
3. Cliquez sur "Run"
4. Entrez les paramètres
5. Cliquez sur "Send"

Exemple avec `getDashboardStats` :
```json
{}
```

### Test via API REST

```bash
curl -X POST \
  -H "X-Parse-Application-Id: your-app-id" \
  -H "X-Parse-Master-Key: your-master-key" \
  -H "Content-Type: application/json" \
  -d '{}' \
  https://parseapi.back4app.com/parse/functions/getDashboardStats
```

## 📈 Monitoring

### Via Dashboard Back4App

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

### Via Cloud Functions

```javascript
// Obtenir la santé du système
const health = await Parse.Cloud.run('getSystemHealth');

// Obtenir les métriques de performance
const metrics = await Parse.Cloud.run('getPerformanceMetrics');

// Obtenir les alertes système
const alerts = await Parse.Cloud.run('getSystemAlerts');
```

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

### Erreur: "Class not found"

**Solution :**
1. Vérifiez que la classe existe dans le Dashboard
2. Créez la classe manuellement
3. Vérifiez les permissions de la classe

### Erreur: "Rate limit exceeded"

**Solution :**
1. Attendez quelques minutes
2. Implémentez un cache pour réduire les requêtes
3. Augmentez les limites de taux dans Back4App

## 📞 Support

- **Documentation Back4App**: https://www.back4app.com/docs
- **Documentation Parse Server**: https://parseplatform.org/parse-server/guide/
- **Communauté Back4App**: https://www.back4app.com/community
- **Support Email**: support@back4app.com

## 🎉 Félicitations !

Votre application SentriAI est maintenant déployée sur Back4App ! 🚀

### Prochaines étapes

1. Configurer le frontend
2. Connecter le frontend au backend
3. Tester l\'application complète
4. Mettre en place le monitoring
5. Configurer les sauvegardes automatiques

### Liens Utiles

- **Dashboard Back4App**: https://dashboard.back4app.com
- **API Documentation**: https://parseapi.back4app.com/parse/docs
- **Server Health**: https://parseapi.back4app.com/health
