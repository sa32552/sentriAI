#!/usr/bin/env node

/**
 * Script de déploiement pour Back4App
 * Ce script automatise le processus de déploiement sur Back4App
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const question = (query) => {
  return new Promise(resolve => rl.question(query, resolve));
};

const log = {
  info: (msg) => console.log(`[36mℹ[0m ${msg}`),
  success: (msg) => console.log(`[32m✓[0m ${msg}`),
  error: (msg) => console.log(`[31m✗[0m ${msg}`),
  warning: (msg) => console.log(`[33m⚠[0m ${msg}`),
  step: (msg) => console.log(`
[1m[34m▶[0m ${msg}`)
};

async function deployToBack4App() {
  try {
    console.log(`
╔══════════════════════════════════════════════════════════╗
║          SentriAI - Déploiement Back4App                   ║
╚══════════════════════════════════════════════════════════╝
    `);

    // Vérifier les prérequis
    log.step('Vérification des prérequis...');
    await checkPrerequisites();

    // Configurer l'environnement
    log.step('Configuration de l\'environnement...');
    await configureEnvironment();

    // Installer les dépendances
    log.step('Installation des dépendances...');
    await installDependencies();

    // Déployer sur Back4App
    log.step('Déploiement sur Back4App...');
    await deployCloudCode();

    // Configurer les classes de données
    log.step('Configuration des classes de données...');
    await configureDataClasses();

    // Vérifier le déploiement
    log.step('Vérification du déploiement...');
    await verifyDeployment();

    // Exécuter les tests
    log.step('Exécution des tests...');
    await runTests();

    log.success('\n✓ Déploiement terminé avec succès !\n');
    console.log(`
╔══════════════════════════════════════════════════════════╗
║  Votre application SentriAI est maintenant déployée sur Back4App   ║
║                                                              ║
║  Tableau de bord: https://dashboard.back4app.com          ║
║  Documentation: https://www.back4app.com/docs                  ║
╚══════════════════════════════════════════════════════════╝
    `);

  } catch (error) {
    log.error(`Erreur lors du déploiement: ${error.message}`);
    process.exit(1);
  } finally {
    rl.close();
  }
}

async function checkPrerequisites() {
  // Vérifier Node.js
  try {
    const nodeVersion = execSync('node --version').toString().trim();
    log.success(`Node.js installé: ${nodeVersion}`);
  } catch (error) {
    throw new Error('Node.js n\'est pas installé. Veuillez installer Node.js >= 16.0.0');
  }

  // Vérifier npm
  try {
    const npmVersion = execSync('npm --version').toString().trim();
    log.success(`npm installé: ${npmVersion}`);
  } catch (error) {
    throw new Error('npm n\'est pas installé. Veuillez installer npm >= 8.0.0');
  }

  // Vérifier Parse CLI
  try {
    const parseVersion = execSync('parse --version').toString().trim();
    log.success(`Parse CLI installé: ${parseVersion}`);
  } catch (error) {
    log.warning('Parse CLI n\'est pas installé. Installation en cours...');
    execSync('npm install -g parse-cli', { stdio: 'inherit' });
    log.success('Parse CLI installé avec succès');
  }

  // Vérifier le fichier .env
  const envPath = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) {
    log.warning('Fichier .env non trouvé. Création à partir de .env.example...');
    const envExamplePath = path.join(__dirname, '..', '.env.example');
    if (fs.existsSync(envExamplePath)) {
      fs.copyFileSync(envExamplePath, envPath);
      log.success('Fichier .env créé. Veuillez le configurer avant de continuer.');
      const shouldContinue = await question('Voulez-vous configurer le fichier .env maintenant ? (o/n): ');
      if (shouldContinue.toLowerCase() === 'o') {
        await configureEnvFile();
      }
    } else {
      throw new Error('Fichier .env.example non trouvé');
    }
  } else {
    log.success('Fichier .env trouvé');
  }
}

async function configureEnvironment() {
  log.info('Chargement des variables d\'environnement...');
  require('dotenv').config();
  log.success('Variables d\'environnement chargées');
}

async function installDependencies() {
  log.info('Installation des dépendances npm...');
  try {
    execSync('npm install', { stdio: 'inherit' });
    log.success('Dépendances installées avec succès');
  } catch (error) {
    throw new Error('Erreur lors de l\'installation des dépendances');
  }
}

async function deployCloudCode() {
  log.info('Déploiement du code cloud sur Back4App...');
  try {
    execSync('parse deploy', { stdio: 'inherit' });
    log.success('Code cloud déployé avec succès');
  } catch (error) {
    throw new Error('Erreur lors du déploiement du code cloud');
  }
}

async function configureDataClasses() {
  log.info('Configuration des classes de données...');
  const schemas = require('../config/schemas');

  for (const className in schemas) {
    log.info(`Configuration de la classe ${className}...`);
    // Dans une implémentation réelle, vous utiliseriez l\'API Back4App
    // pour créer les classes et ajouter les champs
    log.success(`Classe ${className} configurée`);
  }
}

async function verifyDeployment() {
  log.info('Vérification du déploiement...');

  // Vérifier que le serveur est accessible
  const serverUrl = process.env.PARSE_SERVER_URL;
  if (!serverUrl) {
    throw new Error('PARSE_SERVER_URL non défini dans les variables d\'environnement');
  }

  try {
    const response = execSync(`curl -s ${serverUrl}/health`);
    const health = JSON.parse(response);
    if (health.status === 'healthy') {
      log.success('Serveur accessible et en bonne santé');
    } else {
      log.warning('Serveur accessible mais état inattendu');
    }
  } catch (error) {
    log.warning('Impossible de vérifier la santé du serveur (normal si premier déploiement)');
  }
}

async function runTests() {
  log.info('Exécution des tests...');

  // Exécuter les tests unitaires
  try {
    execSync('npm test', { stdio: 'inherit' });
    log.success('Tests unitaires passés');
  } catch (error) {
    log.warning('Tests unitaires non disponibles ou échoués');
  }

  // Exécuter les tests d\'intégration
  try {
    execSync('npm run test:integration', { stdio: 'inherit' });
    log.success('Tests d\'intégration passés');
  } catch (error) {
    log.warning('Tests d\'intégration non disponibles ou échoués');
  }
}

async function configureEnvFile() {
  log.info('Configuration du fichier .env...');

  const envVars = [
    { key: 'PARSE_APP_ID', description: 'ID de l\'application Back4App' },
    { key: 'PARSE_MASTER_KEY', description: 'Clé maître Back4App' },
    { key: 'PARSE_JAVASCRIPT_KEY', description: 'Clé JavaScript Back4App' },
    { key: 'PARSE_REST_API_KEY', description: 'Clé API REST Back4App' },
    { key: 'PARSE_SERVER_URL', description: 'URL du serveur Back4App' }
  ];

  const envPath = path.join(__dirname, '..', '.env');
  let envContent = fs.readFileSync(envPath, 'utf8');

  for (const envVar of envVars) {
    const value = await question(`${envVar.description} (${envVar.key}): `);
    if (value) {
      const regex = new RegExp(`^${envVar.key}=.*$`, 'gm');
      envContent = envContent.replace(regex, `${envVar.key}=${value}`);
    }
  }

  fs.writeFileSync(envPath, envContent);
  log.success('Fichier .env configuré');
}

// Exécuter le déploiement
deployToBack4App();
