// Netlify Functions pour SentriAI
// Fonctions serverless pour l'API

const axios = require('axios');

// Configuration de l'API Parse
const PARSE_APP_ID = process.env.REACT_APP_PARSE_APP_ID;
const PARSE_SERVER_URL = process.env.REACT_APP_PARSE_SERVER_URL;
const PARSE_JAVASCRIPT_KEY = process.env.REACT_APP_PARSE_JAVASCRIPT_KEY;

// Headers communs pour les requêtes Parse
const getHeaders = () => ({
  'X-Parse-Application-Id': PARSE_APP_ID,
  'X-Parse-JavaScript-Key': PARSE_JAVASCRIPT_KEY,
  'Content-Type': 'application/json'
});

// Handler pour les requêtes API
exports.handler = async (event, context) => {
  // Gérer uniquement les requêtes POST
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: 'Method not allowed' })
    };
  }

  try {
    const { functionName, params } = JSON.parse(event.body);
    const response = await axios.post(
      `${PARSE_SERVER_URL}/functions/${functionName}`,
      params,
      { headers: getHeaders() }
    );

    return {
      statusCode: 200,
      body: JSON.stringify(response.data)
    };
  } catch (error) {
    return {
      statusCode: error.response?.status || 500,
      body: JSON.stringify({
        error: error.message,
        details: error.response?.data
      })
    };
  }
};
