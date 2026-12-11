import { INITIAL_NEWS } from '../src/data/mockData';
import { INITIAL_GALLERY_MEDIA } from '../src/data/mediaData';

export const config = {
  runtime: 'edge',
};

const BACKEND_MISSING_MESSAGE =
  'Live backend server is not connected. Deploy your Express + MongoDB backend (e.g. Render) and set BACKEND_URL (or VITE_API_BASE_URL) in Vercel Environment Variables, then redeploy.';

function parseBackendOrigin(rawValue: string | undefined): string | null {
  const trimmed = (rawValue || '').trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.protocol === 'http:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
      return null;
    }
    return `${parsed.origin}${parsed.pathname === '/' ? '' : parsed.pathname}`;
  } catch {
    return null;
  }
}

export default async function handler(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname;
  const method = request.method;

  const jsonHeaders = {
    'Content-Type': 'application/json',
  };

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  const configuredBackend = parseBackendOrigin(process.env.BACKEND_URL || process.env.BACKEND_API_URL);
  if (configuredBackend) {
    try {
      const targetUrl = `${configuredBackend}${pathname}${url.search}`;
      const proxyHeaders = new Headers();
      const contentType = request.headers.get('content-type');
      const authorization = request.headers.get('authorization');
      const accept = request.headers.get('accept');
      if (contentType) proxyHeaders.set('content-type', contentType);
      if (authorization) proxyHeaders.set('authorization', authorization);
      if (accept) proxyHeaders.set('accept', accept);

      const hasBody = method !== 'GET' && method !== 'HEAD';
      const upstreamResponse = await fetch(targetUrl, {
        method,
        headers: proxyHeaders,
        body: hasBody ? await request.arrayBuffer() : undefined,
      });

      const responseHeaders = new Headers(upstreamResponse.headers);
      responseHeaders.delete('content-encoding');
      responseHeaders.delete('content-length');
      return new Response(upstreamResponse.body, {
        status: upstreamResponse.status,
        statusText: upstreamResponse.statusText,
        headers: responseHeaders,
      });
    } catch (err: any) {
      return new Response(
        JSON.stringify({
          error: `Unable to reach the configured backend server (${err?.message || 'upstream error'}).`,
        }),
        { status: 502, headers: jsonHeaders }
      );
    }
  }

  if (pathname === '/api/health') {
    return new Response(
      JSON.stringify({
        status: 'ok',
        school: 'Peculiar College Doma',
        academicSession: '2026/2027',
        edge: 'vercel-frontend',
        backendConnected: false,
        timestamp: new Date().toISOString(),
      }),
      { status: 200, headers: jsonHeaders }
    );
  }

  if (pathname === '/api/news' && method === 'GET') {
    return new Response(JSON.stringify({ news: INITIAL_NEWS.filter((n) => n.published) }), {
      status: 200,
      headers: jsonHeaders,
    });
  }

  if (pathname === '/api/gallery' && method === 'GET') {
    return new Response(JSON.stringify({ gallery: INITIAL_GALLERY_MEDIA.filter((g) => g.published) }), {
      status: 200,
      headers: jsonHeaders,
    });
  }

  return new Response(
    JSON.stringify({
      error: BACKEND_MISSING_MESSAGE,
      endpoint: pathname,
    }),
    { status: 503, headers: jsonHeaders }
  );
}
