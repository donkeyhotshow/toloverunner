import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const port = Number(process.env.PORT ?? 3000);

createServer((request, response) => {
  const path = (request.url ?? '').split('?')[0];
  const health = path === '/api/health';
  const allowed = request.method === 'GET' || request.method === 'HEAD';
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');
  response.statusCode = !allowed ? 405 : health ? 200 : 404;
  if (!allowed) response.setHeader('Allow', 'GET, HEAD');
  const data = health && allowed
    ? { status: 'UP', version, uptime: process.uptime() }
    : { error: allowed ? 'Not found' : 'Method not allowed' };
  response.end(request.method === 'HEAD' ? undefined : JSON.stringify(data));
}).listen(port, '0.0.0.0');
