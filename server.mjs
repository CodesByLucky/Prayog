import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

const GROQ_ALLOWED = new Set(['chat/completions', 'audio/transcriptions']);
const MAX_BODY_BYTES = 24 * 1024 * 1024;
const WISPR_TOKEN_URL = 'https://platform-api.wisprflow.ai/api/v1/dash/generate_access_token';
const WISPR_TOKEN_SECONDS = 600;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

function sendJson(res, status, payload, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

async function readBody(req, maxBytes) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) {
      return null;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function handleGroq(req, res, url) {
  const key = process.env.GROQ_API_KEY;
  const apiPath = url.searchParams.get('path') || '';

  if (apiPath === 'status') {
    sendJson(res, 200, { groq: Boolean(key) });
    return;
  }
  if (!key) {
    sendJson(res, 503, { error: 'GROQ_API_KEY is not configured on the server.' });
    return;
  }
  if (req.method !== 'POST' || !GROQ_ALLOWED.has(apiPath)) {
    sendJson(res, 400, { error: 'Unsupported request.' });
    return;
  }

  const body = await readBody(req, MAX_BODY_BYTES);
  if (body === null) {
    sendJson(res, 413, { error: 'Request too large.' });
    return;
  }

  const headers = { Authorization: `Bearer ${key}` };
  if (req.headers['content-type']) {
    headers['Content-Type'] = req.headers['content-type'];
  }

  const upstream = await fetch(`https://api.groq.com/openai/v1/${apiPath}`, {
    method: 'POST',
    headers,
    body,
  });

  res.writeHead(upstream.status, {
    'Content-Type': upstream.headers.get('content-type') || 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(Buffer.from(await upstream.arrayBuffer()));
}

async function handleWisprToken(req, res) {
  const key = process.env.WISPR_API_KEY;

  if (req.method === 'GET') {
    sendJson(res, 200, { wispr: Boolean(key) });
    return;
  }
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  if (!key) {
    sendJson(res, 503, { error: 'WISPR_API_KEY is not configured on the server.' });
    return;
  }

  const upstream = await fetch(WISPR_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      client_id: `prayog-${randomUUID()}`,
      duration_secs: WISPR_TOKEN_SECONDS,
    }),
  });

  if (!upstream.ok) {
    sendJson(res, 502, { error: 'Wispr token request failed.' });
    return;
  }

  const data = await upstream.json();
  if (!data?.access_token) {
    sendJson(res, 502, { error: 'Wispr returned no token.' });
    return;
  }

  sendJson(res, 200, {
    access_token: data.access_token,
    expires_in: data.expires_in ?? WISPR_TOKEN_SECONDS,
  });
}

async function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  const relativePath = decodedPath.replace(/^\/+/, '') || 'index.html';
  let filePath = path.resolve(DIST_DIR, relativePath);

  if (filePath !== DIST_DIR && !filePath.startsWith(DIST_DIR + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  let fileInfo;
  try {
    fileInfo = await stat(filePath);
    if (fileInfo.isDirectory()) {
      filePath = path.join(filePath, 'index.html');
      fileInfo = await stat(filePath);
    }
  } catch {
    if (path.extname(relativePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    filePath = path.join(DIST_DIR, 'index.html');
    try {
      fileInfo = await stat(filePath);
    } catch {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Build output not found.');
      return;
    }
  }

  const ext = path.extname(filePath).toLowerCase();
  const isImmutableAsset = filePath.startsWith(path.join(DIST_DIR, 'assets') + path.sep);
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Content-Length': fileInfo.size,
    'Cache-Control': isImmutableAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
  });

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

    if (url.pathname === '/api/groq') {
      await handleGroq(req, res, url);
      return;
    }
    if (url.pathname === '/api/wispr-token') {
      await handleWisprToken(req, res);
      return;
    }

    await serveStatic(req, res, url.pathname);
  } catch (error) {
    console.error('Unhandled request error:', error);
    if (!res.headersSent) {
      sendJson(res, 500, { error: 'Internal server error.' });
    } else {
      res.end();
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Prayog listening on http://${HOST}:${PORT}`);
});

function shutdown() {
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
