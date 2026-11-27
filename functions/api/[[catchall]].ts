import { INITIAL_NEWS } from '../../src/data/mockData';
import { INITIAL_GALLERY_MEDIA } from '../../src/data/mediaData';

const BACKEND_MISSING_MESSAGE =
  'Live backend server is not connected. Deploy the Express + MongoDB backend (e.g. Google Cloud Run) and set BACKEND_URL in Cloudflare Pages Environment Variables (or open the Cloud Run URL directly) to sign in as Super Admin and onboard users.';

export async function onRequest(context: any): Promise<Response> {
  const { request, env } = context;
  const url = new URL(request.url);
  const pathname = url.pathname;
  const method = request.method;

  const corsHeaders = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  // If BACKEND_URL (or BACKEND_API_URL) is configured in Cloudflare Pages,
  // proxy all /api/* traffic to the live Node.js + Express + MongoDB backend.
  const configuredBackend = (env?.BACKEND_URL || env?.BACKEND_API_URL || '').trim().replace(/\/+$/, '');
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
      responseHeaders.set('Access-Control-Allow-Origin', '*');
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
        { status: 502, headers: corsHeaders }
      );
    }
  }

  // Static/edge mode when no live backend server is connected yet
  if (pathname === '/api/health') {
    return new Response(
      JSON.stringify({
        status: 'ok',
        school: 'Peculiar College Doma',
        academicSession: '2026/2027',
        edge: 'cloudflare-pages-static',
        backendConnected: false,
        timestamp: new Date().toISOString(),
      }),
      { status: 200, headers: corsHeaders }
    );
  }

  if (pathname === '/api/news' && method === 'GET') {
    return new Response(JSON.stringify({ news: INITIAL_NEWS.filter((n) => n.published) }), {
      status: 200,
      headers: corsHeaders,
    });
  }

  if (pathname === '/api/gallery' && method === 'GET') {
    return new Response(JSON.stringify({ gallery: INITIAL_GALLERY_MEDIA.filter((g) => g.published) }), {
      status: 200,
      headers: corsHeaders,
    });
  }

  // Never simulate Super Admin login, user onboarding, or database writes in stateless Edge memory.
  return new Response(
    JSON.stringify({
      error: BACKEND_MISSING_MESSAGE,
      endpoint: pathname,
    }),
    { status: 503, headers: corsHeaders }
  );
}
