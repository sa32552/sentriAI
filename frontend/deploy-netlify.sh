#!/bin/bash
# SentriAI Deployment Script for Netlify

echo "Deploying SentriAI to Netlify..."

# Install dependencies
npm install

# Build the application
npm run build

# Deploy to Netlify
netlify deploy --prod

echo "Deployment completed successfully!"
