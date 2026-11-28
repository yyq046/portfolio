import { env } from "cloudflare:workers";
import {
  requireAdmin,
  checkOrigin,
  errorResponse,
  upsert,
} from "../../../lib/server";
export const dynamic = "force-dynamic";
const allowed: Record<string, string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "image/gif": ["gif"],
  "video/mp4": ["mp4"],
  "video/webm": ["webm"],
  "application/pdf": ["pdf"],
};
export async function POST(req: Request) {
  try {
    checkOrigin(req);
    await requireAdmin();
    const size = Number(req.headers.get("content-length"));
    if (!Number.isInteger(size) || size <= 0 || size > 50 * 1024 * 1024)
      throw new Error("文件为空、大小未知或超过50MB");
    const name = decodeURIComponent(req.headers.get("x-file-name") || "").slice(
      0,
      200,
    );
    const type = req.headers.get("content-type") || "";
    const ext = name.split(".").pop()!.toLowerCase();
    if (!allowed[type]?.includes(ext))
      throw new Error("支持 JPG、PNG、WebP、GIF、MP4、WebM、PDF");
    const data = await req.arrayBuffer();
    if (data.byteLength !== size) throw new Error("文件传输不完整");
    const b = new Uint8Array(data);
    const ascii = (start: number, end: number) =>
      String.fromCharCode(...b.slice(start, end));
    const valid =
      type === "image/jpeg"
        ? b[0] === 255 && b[1] === 216
        : type === "image/png"
          ? b[0] === 137 && ascii(1, 4) === "PNG"
          : type === "image/gif"
            ? ascii(0, 3) === "GIF"
            : type === "image/webp"
              ? ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP"
              : type === "application/pdf"
                ? ascii(0, 5) === "%PDF-"
                : type === "video/mp4"
                  ? ascii(4, 8) === "ftyp"
                  : b[0] === 26 && b[1] === 69 && b[2] === 223 && b[3] === 163;
    if (!valid) throw new Error("文件内容与类型不匹配");
    if (!env.BUCKET) throw new Error("文件存储未绑定");
    const id = crypto.randomUUID();
    const key = `media/${id}.${ext}`;
    await env.BUCKET.put(key, data, {
      httpMetadata: { contentType: type },
    });
    const item = {
      id,
      title: name,
      key,
      mime: type,
      size: size,
      url: "/api/media/" + id,
      status: "draft",
      sort: 0,
      deleted: 0,
      updated: new Date().toISOString(),
    };
    try {
      await upsert("media_assets", item).run();
    } catch (e) {
      await env.BUCKET.delete(key);
      throw e;
    }
    return Response.json(item);
  } catch (e) {
    return errorResponse(e);
  }
}
