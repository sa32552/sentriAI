// Vercel API Route pour la vérification de santé
// Cette route vérifie que le backend Back4App est accessible

export default async function handler(req, res) {
  try {
    const response = await fetch(
      `${process.env.REACT_APP_PARSE_SERVER_URL}/health`,
      {
        method: 'GET',
        headers: {
          'X-Parse-Application-Id': process.env.REACT_APP_PARSE_APP_ID,
          'X-Parse-JavaScript-Key': process.env.REACT_APP_PARSE_JAVASCRIPT_KEY
        }
      }
    );

    const data = await response.json();

    if (response.ok) {
      res.status(200).json({
        status: 'ok',
        frontend: 'healthy',
        backend: data.status || 'healthy',
        timestamp: new Date().toISOString()
      });
    } else {
      res.status(503).json({
        status: 'error',
        message: 'Backend is not responding',
        error: data
      });
    }
  } catch (error) {
    res.status(503).json({
      status: 'error',
      message: 'Failed to connect to backend',
      error: error.message
    });
  }
}
