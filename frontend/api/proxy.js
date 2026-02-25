// Vercel API Route Proxy pour SentriAI
// Proxy pour les requêtes vers l'API Parse Back4App

export default async function handler(req, res) {
  // Gérer les requêtes OPTIONS (CORS preflight)
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Parse-Application-Id, X-Parse-JavaScript-Key, X-Parse-Session-Token');
    return res.status(200).end();
  }

  try {
    const { path } = req.query;
    const parseServerUrl = process.env.REACT_APP_PARSE_SERVER_URL;
    const parseAppId = process.env.REACT_APP_PARSE_APP_ID;
    const parseJavascriptKey = process.env.REACT_APP_PARSE_JAVASCRIPT_KEY;

    // Construire l'URL complète
    const url = `${parseServerUrl}${path}`;

    // Préparer les en-têtes
    const headers = {
      'X-Parse-Application-Id': parseAppId,
      'X-Parse-JavaScript-Key': parseJavascriptKey,
      'Content-Type': req.headers['content-type'] || 'application/json'
    };

    // Ajouter le token de session si présent
    if (req.headers['x-parse-session-token']) {
      headers['X-Parse-Session-Token'] = req.headers['x-parse-session-token'];
    }

    // Effectuer la requête
    const response = await fetch(url, {
      method: req.method,
      headers,
      body: req.body ? JSON.stringify(req.body) : undefined
    });

    const data = await response.json();

    // Retourner la réponse avec les en-têtes CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Parse-Application-Id, X-Parse-JavaScript-Key, X-Parse-Session-Token');
    res.status(response.status).json(data);
  } catch (error) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.status(500).json({
      error: error.message,
      message: 'Failed to proxy request to Parse Server'
    });
  }
}
