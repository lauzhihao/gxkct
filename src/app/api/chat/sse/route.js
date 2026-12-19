export async function GET(request) {
  const backendUrl = "http://127.0.0.1:38080/api/chat/sse"

  let backendResponse
  try {
    backendResponse = await fetch(backendUrl, {
      method: "GET",
      headers: {
        Accept: "text/event-stream",
        "Cache-Control": "no-cache",
      },
      signal: request?.signal,
    })
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return new Response(null, { status: 499 })
    }
    console.error("[chat/sse] upstream connect failed:", error)
    return new Response("SSE upstream unavailable", { status: 502 })
  }

  if (!backendResponse.ok || !backendResponse.body) {
    return new Response("SSE upstream error", { status: backendResponse.status || 502 })
  }

  const { readable, writable } = new TransformStream()
  backendResponse.body.pipeTo(writable).catch((error) => {
    if (!(error instanceof Error && error.name === "AbortError")) {
      console.error("[chat/sse] stream closed with error:", error)
    }
  })

  return new Response(readable, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  })
}