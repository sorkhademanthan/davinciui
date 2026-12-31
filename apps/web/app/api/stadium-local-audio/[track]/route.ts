import { readFile } from "node:fs/promises";
import { getLocalStadiumAudio } from "@/lib/stadium-local-audio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ track: string }> };

async function serve(request: Request, { params }: Context, head: boolean) {
  // Private development playback only, never a production asset endpoint.
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(new URL(request.url).hostname)
  )
    return new Response(null, { status: 404 });
  const file = getLocalStadiumAudio((await params).track);
  if (!file) return new Response(null, { status: 404 });
  const headers = new Headers({
    "Content-Type": "audio/mpeg",
    "Cache-Control": "private, no-store",
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
  });
  const range = request.headers.get("range");
  let start = 0;
  let end = file.size - 1;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (match && (match[1] || match[2])) {
      if (match[1]) {
        start = Number(match[1]);
        if (match[2]) end = Math.min(end, Number(match[2]));
      } else {
        start = Math.max(0, file.size - Number(match[2]));
      }
    } else start = file.size;
    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start > end ||
      start >= file.size
    ) {
      headers.set("Content-Range", "bytes */" + file.size);
      return new Response(null, { status: 416, headers });
    }
    headers.set(
      "Content-Range",
      "bytes " + start + "-" + end + "/" + file.size,
    );
  }
  headers.set("Content-Length", String(end - start + 1));
  try {
    const body = head
      ? null
      : new Uint8Array(await readFile(file.path)).slice(start, end + 1);
    return new Response(body, { status: range ? 206 : 200, headers });
  } catch {
    return new Response(null, { status: 404 });
  }
}

export function GET(request: Request, context: Context) {
  return serve(request, context, false);
}
export function HEAD(request: Request, context: Context) {
  return serve(request, context, true);
}
