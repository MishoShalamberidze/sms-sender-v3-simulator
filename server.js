'use strict';

const http = require('http');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 8090;
const AUTH_TOKEN = process.env.AUTH_TOKEN || 'simulator-test-token';
const CHANNEL = process.env.CHANNEL || 'asseco';
const MAX_BODY_BYTES = 64 * 1024;

function send(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function safeEqual(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

function isAuthorized(req) {
  let token = req.headers['authorization'] || '';
  if (token.toLowerCase().startsWith('bearer ')) token = token.slice(7);
  const channel = req.headers['channel'] || '';
  return safeEqual(token.trim(), AUTH_TOKEN) && safeEqual(channel.trim(), CHANNEL);
}

const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Returns a list of validation errors; empty list means the body is valid.
function validate(body) {
  const errors = [];
  if (!isPlainObject(body)) return ['body must be a JSON object'];
  const data = body.data;
  if (!isPlainObject(data)) return ['data is required and must be an object'];

  if (!(isNonEmptyString(data.product_id) || Number.isInteger(data.product_id))) {
    errors.push('data.product_id is required');
  }
  if (!isNonEmptyString(data.message_code)) {
    errors.push('data.message_code is required');
  }
  if (!isNonEmptyString(data.client_address)) {
    errors.push('data.client_address is required');
  } else if (!/^\d{9,15}$/.test(data.client_address.trim())) {
    errors.push('data.client_address must contain 9-15 digits');
  }
  if (!isPlainObject(data.arguments)) {
    errors.push('data.arguments is required and must be an object');
  } else if (!isNonEmptyString(data.arguments.text)) {
    errors.push('data.arguments.text is required');
  }
  return errors;
}

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    return send(res, 200, { status: 'ok' });
  }
  const path = req.url.split('?')[0].replace(/\/+$/, '');
  if (path !== '/send-sms') {
    return send(res, 404, { success: false, error: 'Not found' });
  }
  if (req.method !== 'POST') {
    return send(res, 405, { success: false, error: 'Method not allowed' });
  }

  const chunks = [];
  let size = 0;
  let aborted = false;

  req.on('data', (chunk) => {
    if (aborted) return;
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      aborted = true;
      send(res, 400, { success: false, error: 'Bad request', details: ['body too large'] });
      req.destroy();
      return;
    }
    chunks.push(chunk);
  });

  req.on('end', () => {
    if (aborted) return;
    const ts = new Date().toISOString();

    if (!isAuthorized(req)) {
      console.log(`${ts} ${req.method} ${req.url} -> 401`);
      return send(res, 401, { success: false, error: 'Unauthorized' });
    }

    let body;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      console.log(`${ts} ${req.method} ${req.url} -> 400 (invalid JSON)`);
      return send(res, 400, { success: false, error: 'Bad request', details: ['body is not valid JSON'] });
    }

    const errors = validate(body);
    if (errors.length) {
      console.log(`${ts} ${req.method} ${req.url} -> 400 ${JSON.stringify(errors)}`);
      return send(res, 400, { success: false, error: 'Bad request', details: errors });
    }

    const messageId = crypto.randomUUID();
    console.log(`${ts} ${req.method} ${req.url} -> 200 to=${body.data.client_address} id=${messageId}`);
    return send(res, 200, {
      success: true,
      message: 'SMS sent successfully',
      message_id: messageId,
    });
  });
});

server.listen(PORT, () => {
  console.log(`SMS sender simulator listening on port ${PORT}`);
});

const shutdown = () => server.close(() => process.exit(0));
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
