# SentriAI Backend Dockerfile
# Multi-stage build pour optimiser la taille de l'image

# Stage 1: Build
FROM node:18-alpine AS builder

WORKDIR /app

# Copier les fichiers de package
COPY package*.json ./

# Installer les dépendances de production
RUN npm ci --only=production

# Copier le code source
COPY . .

# Stage 2: Production
FROM node:18-alpine

WORKDIR /app

# Installer les dépendances de production uniquement
COPY package*.json ./
RUN npm ci --only=production && npm cache clean --force

# Copier les modules node du builder
COPY --from=builder /app/node_modules ./node_modules

# Copier le code source
COPY . .

# Créer un utilisateur non-root pour la sécurité
RUN addgroup -g 1001 -S nodejs && \
    adduser -S -u 1001 -G nodejs sentriai && \
    chown -R sentriai:nodejs /app

# Passer à l'utilisateur non-root
USER sentriai

# Exposer le port
EXPOSE 1337

# Variables d'environnement par défaut
ENV NODE_ENV=production
ENV PORT=1337

# Vérification de santé
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD node -e "require('http').get('http://localhost:1337/health', (r) => {if (r.statusCode !== 200) throw new Error(r.statusCode)})"

# Démarrer l'application
CMD ["node", "parse-server.js"]
