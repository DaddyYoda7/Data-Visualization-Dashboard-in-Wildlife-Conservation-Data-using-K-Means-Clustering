import { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function resolveBackendBase(): string {
  const raw = (process.env.BACKEND_INTERNAL_URL || "http://127.0.0.1:8000").trim();
  let normalized: string;
  if (raw.startsWith("http://") || raw.startsWith("https://")) {
    normalized = raw;
  } else if (raw.includes("localhost") || raw.includes("127.0.0.1")) {
    normalized = `http://${raw}`;
  } else {
    const hostOnly = raw.split(":")[0];
    normalized = hostOnly.includes(".")
      ? `https://${hostOnly}`
      : `https://${hostOnly}.onrender.com`;
  }
  const clean = normalized.replace(/\/+$/, "");
  return clean.endsWith("/api/v1") ? clean : `${clean}/api/v1`;
}

async function proxyRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<Response> {
  const { path } = await context.params;
  const targetUrl = new URL(`${resolveBackendBase()}/${path.join("/")}`);
  targetUrl.search = req.nextUrl.search;

  const forwardHeaders = new Headers();
  const contentType = req.headers.get("content-type");
  if (contentType) forwardHeaders.set("content-type", contentType);
  const accept = req.headers.get("accept");
  if (accept) forwardHeaders.set("accept", accept);

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const body = hasBody ? await req.arrayBuffer() : undefined;

  try {
    const upstream = await fetch(targetUrl.toString(), {
      method: req.method,
      headers: forwardHeaders,
      body,
      cache: "no-store",
    });

    const respHeaders = new Headers();
    for (const key of ["content-type", "content-disposition", "x-process-time-ms", "cache-control"]) {
      const val = upstream.headers.get(key);
      if (val) respHeaders.set(key, val);
    }

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: respHeaders,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Upstream proxy error";
    return Response.json(
      { detail: `Proxy failed reaching ${targetUrl.origin}: ${msg}` },
      { status: 502 }
    );
  }
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(req, ctx);
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(req, ctx);
}
