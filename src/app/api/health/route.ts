// Lightweight liveness check for the keep-warm ping and the wake-up page.
// It does not touch the database or the session, so it answers as soon as the server is up.
export const dynamic = "force-dynamic";

const startedAt = Date.now();

const headers = {
  "Cache-Control": "no-store",
  // The wake-up page is served from another origin (GitHub Pages) and polls this route.
  "Access-Control-Allow-Origin": "*",
};

export function GET() {
  return Response.json(
    { ok: true, uptimeSeconds: Math.round((Date.now() - startedAt) / 1000) },
    { headers },
  );
}

export function HEAD() {
  return new Response(null, { headers });
}
