import { NextRequest } from "next/server"

const UPSTREAM_ORIGIN = "http://127.0.0.1:5000"

const HOP_BY_HOP_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "host",
  "content-length",
  "content-encoding",
])

function isLocalProxyEnabled(): boolean {
  const env = process.env.NEXT_PUBLIC_ENVIRONMENT
  return env !== "preview" && env !== "production"
}

function buildUpstreamUrl(request: NextRequest, pathSegments: string[]): string {
  const encodedPath = pathSegments.map((segment) => encodeURIComponent(segment)).join("/")
  const search = request.nextUrl.search
  return `${UPSTREAM_ORIGIN}/${encodedPath}${search}`
}

function filterRequestHeaders(source: Headers): Headers {
  const headers = new Headers()
  source.forEach((value, key) => {
    if (!HOP_BY_HOP_HEADERS.has(key.toLowerCase())) {
      headers.set(key, value)
    }
  })
  return headers
}

function filterResponseHeaders(source: Headers): Headers {
  const headers = new Headers()
  source.forEach((value, key) => {
    if (!HOP_BY_HOP_HEADERS.has(key.toLowerCase())) {
      headers.set(key, value)
    }
  })
  const contentType = source.get("content-type")
  if (contentType && contentType.includes("text/event-stream")) {
    headers.set("Cache-Control", "no-cache, no-transform")
    headers.set("X-Accel-Buffering", "no")
  }
  return headers
}

async function proxyRequest(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  if (!isLocalProxyEnabled()) {
    return new Response("Not Found", { status: 404 })
  }

  const { path } = await context.params
  const upstreamUrl = buildUpstreamUrl(request, path)
  const method = request.method
  const hasBody = method !== "GET" && method !== "HEAD" && method !== "OPTIONS"

  try {
    const upstreamResponse = await fetch(upstreamUrl, {
      method,
      headers: filterRequestHeaders(request.headers),
      body: hasBody ? request.body : undefined,
      signal: request.signal,
      ...(hasBody ? { duplex: "half" as const } : {}),
    } as RequestInit)

    return new Response(upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: filterResponseHeaders(upstreamResponse.headers),
    })
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return new Response(null, { status: 499 })
    }
    console.error("[lang-chain proxy] upstream request failed:", method, upstreamUrl, error)
    return Response.json(
      { error: "Upstream LangGraph service unavailable" },
      { status: 502 },
    )
  }
}

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export const GET = proxyRequest
export const POST = proxyRequest
export const PUT = proxyRequest
export const DELETE = proxyRequest
export const OPTIONS = proxyRequest
