import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const BLOCKED_FILES = new Set([
  '/server.js',
  '/package.json',
  '/package-lock.json',
  '/metadata.json',
]);

app.use((req, res, next) => {
  let normalizedPath;
  try {
    normalizedPath = decodeURIComponent(req.path || '/');
  } catch {
    res.status(400).end();
    return;
  }
  if (
    normalizedPath.startsWith('/.') ||
    normalizedPath.startsWith('/node_modules') ||
    BLOCKED_FILES.has(normalizedPath)
  ) {
    res.status(404).end();
    return;
  }
  next();
});

const ROTAS_API_URL = 'https://hub.techmetria.com.br/wp-json/rotas-api/v1/condominios';

app.get('/api/rotas/condominios', async (req, res) => {
  const auth = req.get('authorization');
  if (!auth) {
    res.status(401).json({ message: 'Chave da API não informada' });
    return;
  }

  const rawLimit = Number.parseInt(String(req.query.limit ?? '500'), 10);
  const rawOffset = Number.parseInt(String(req.query.offset ?? '0'), 10);
  const limit = Number.isFinite(rawLimit) ? Math.min(500, Math.max(1, rawLimit)) : 500;
  const offset = Number.isFinite(rawOffset) ? Math.max(0, rawOffset) : 0;
  const total = req.query.total === 'true' ? 'true' : 'false';

  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
    total,
  });

  try {
    const upstream = await fetch(`${ROTAS_API_URL}?${params.toString()}`, {
      method: 'GET',
      headers: {
        Authorization: auth,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(20000),
    });

    const contentType = upstream.headers.get('content-type') || 'application/json; charset=utf-8';
    const body = await upstream.text();
    res.status(upstream.status).set('Content-Type', contentType).send(body);
  } catch (err) {
    const isTimeout = err && (err.name === 'TimeoutError' || err.name === 'AbortError');
    res.status(isTimeout ? 504 : 502).json({
      message: isTimeout
        ? 'Tempo esgotado ao conectar com a API de rotas'
        : 'Não foi possível conectar com a API de rotas',
    });
  }
});

app.use(
  express.static(__dirname, {
    index: 'index.html',
    dotfiles: 'ignore',
  })
);

app.use((req, res) => {
  if (req.method === 'GET' || req.method === 'HEAD') {
    res.sendFile(path.join(__dirname, 'index.html'));
    return;
  }
  res.status(404).end();
});

app.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});
