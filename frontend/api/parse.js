// Vercel API Route pour les fonctions Parse Cloud
// Cette route permet d'appeler les fonctions cloud Parse

export default async function handler(req, res) {
  // Gérer les requêtes OPTIONS (CORS preflight)
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Parse-Application-Id, X-Parse-JavaScript-Key, X-Parse-Session-Token');
    return res.status(200).end();
  }

  // Vérifier que la méthode est POST
  if (req.method !== 'POST') {
    return res.status(405).json({
      error: 'Method not allowed',
      message: 'Only POST requests are supported'
    });
  }

  try {
    const { functionName, params } = req.body;
    const parseServerUrl = process.env.REACT_APP_PARSE_SERVER_URL;
    const parseAppId = process.env.REACT_APP_PARSE_APP_ID;
    const parseJavascriptKey = process.env.REACT_APP_PARSE_JAVASCRIPT_KEY;

    // Vérifier que le nom de la fonction est fourni
    if (!functionName) {
      return res.status(400).json({
        error: 'Bad request',
        message: 'functionName is required'
      });
    }

    // Construire l'URL pour la fonction cloud
    const url = `${parseServerUrl}/functions/${functionName}`;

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
      method: 'POST',
      headers,
      body: JSON.stringify(params || {})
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
      message: 'Failed to call Parse Cloud Function'
    });
  }
}
