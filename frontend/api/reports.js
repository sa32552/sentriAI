// Vercel API Route pour les rapports de conformité
// Cette route permet de gérer les rapports de conformité via Back4App

export default async function handler(req, res) {
  // Gérer les requêtes OPTIONS (CORS preflight)
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Parse-Application-Id, X-Parse-JavaScript-Key, X-Parse-Session-Token');
    return res.status(200).end();
  }

  try {
    const parseServerUrl = process.env.REACT_APP_PARSE_SERVER_URL;
    const parseAppId = process.env.REACT_APP_PARSE_APP_ID;
    const parseJavascriptKey = process.env.REACT_APP_PARSE_JAVASCRIPT_KEY;
    const { path } = req.query;

    // Construire l'URL pour la requête
    let url = `${parseServerUrl}/classes/ComplianceReport`;

    // Si un ID est fourni dans le chemin, l'ajouter à l'URL
    if (path && path[0]) {
      url += `/${path[0]}`;
    }

    // Préparer les en-têtes
    const headers = {
      'X-Parse-Application-Id': parseAppId,
      'X-Parse-JavaScript-Key': parseJavascriptKey,
      'Content-Type': 'application/json'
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
      message: 'Failed to handle compliance reports'
    });
  }
}
