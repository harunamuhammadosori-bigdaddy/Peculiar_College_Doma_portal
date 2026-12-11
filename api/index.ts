import type { IncomingMessage, ServerResponse } from 'node:http';

interface VercelRequest extends IncomingMessage {
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

const BACKEND_MISSING_MESSAGE =
  'Live backend server is not connected. Set BACKEND_URL in Vercel Environment Variables to your Render backend URL and trigger a Redeploy on Vercel.';

function parseBackendOrigin(rawValue: string | undefined): string | null {
  const trimmed = (rawValue || '').trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.protocol === 'http:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
      return null;
    }
    return `${parsed.origin}${parsed.pathname === '/' ? '' : parsed.pathname}`;
  } catch {
    return null;
  }
}

async function readRequestBody(req: VercelRequest): Promise<Buffer | undefined> {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD') return undefined;

  if (req.body !== undefined && req.body !== null) {
    if (Buffer.isBuffer(req.body)) return req.body;
    if (typeof req.body === 'string') return Buffer.from(req.body, 'utf8');
    return Buffer.from(JSON.stringify(req.body), 'utf8');
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return chunks.length > 0 ? Buffer.concat(chunks) : undefined;
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: VercelRequest, res: ServerResponse): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();

  if (method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const parsedReqUrl = new URL(req.url || '/', 'http://localhost');
  const rawPathParam = req.query?.__path ?? parsedReqUrl.searchParams.get('__path');
  const pathSuffix = Array.isArray(rawPathParam) ? rawPathParam.join('/') : (rawPathParam || '');

  let apiPath: string;
  if (pathSuffix) {
    apiPath = `/api/${pathSuffix.replace(/^\/+/, '')}`;
  } else if (parsedReqUrl.pathname.startsWith('/api/') && parsedReqUrl.pathname !== '/api/index') {
    apiPath = parsedReqUrl.pathname;
  } else {
    apiPath = '/api/health';
  }

  const configuredBackend = parseBackendOrigin(
    process.env.BACKEND_URL || process.env.BACKEND_API_URL || process.env.VITE_API_BASE_URL
  );

  if (!configuredBackend) {
    sendJson(res, 503, {
      error: BACKEND_MISSING_MESSAGE,
      endpoint: apiPath,
    });
    return;
  }

  const forwardParams = new URLSearchParams(parsedReqUrl.searchParams);
  forwardParams.delete('__path');
  const queryString = forwardParams.toString();
  const targetUrl = `${configuredBackend}${apiPath}${queryString ? `?${queryString}` : ''}`;

  try {
    const proxyHeaders = new Headers();
    const contentType = req.headers['content-type'];
    const authorization = req.headers['authorization'];
    const accept = req.headers['accept'];
    if (typeof contentType === 'string') proxyHeaders.set('content-type', contentType);
    if (typeof authorization === 'string') proxyHeaders.set('authorization', authorization);
    if (typeof accept === 'string') proxyHeaders.set('accept', accept);

    const bodyBuffer = await readRequestBody(req);
    const upstreamResponse = await fetch(targetUrl, {
      method,
      headers: proxyHeaders,
      body: bodyBuffer ? new Uint8Array(bodyBuffer) : undefined,
      signal: AbortSignal.timeout(45000),
    });

    res.statusCode = upstreamResponse.status;
    upstreamResponse.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (
        lower === 'content-encoding' ||
        lower === 'content-length' ||
        lower === 'transfer-encoding' ||
        lower === 'connection'
      ) {
        return;
      }
      res.setHeader(key, value);
    });

    const responseBuf = Buffer.from(await upstreamResponse.arrayBuffer());
    res.end(responseBuf);
  } catch (err: any) {
    sendJson(res, 502, {
      error: `Unable to reach your Render backend server (${err?.message || 'upstream timeout'}). If Render is waking up from sleep, wait 30 seconds and try again.`,
      endpoint: apiPath,
    });
  }
}
