import { env } from "cloudflare:workers";
import {
  isAdmin,
  db,
  upsert,
  validateItem,
  checkOrigin,
  errorResponse,
} from "../../../lib/server";
export const dynamic = "force-dynamic";
const mimeTypes: Record<string, string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "image/gif": ["gif"],
  "video/mp4": ["mp4"],
  "video/webm": ["webm"],
  "application/pdf": ["pdf"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [
    "docx",
  ],
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": [
    "pptx",
  ],
};
const hashBytes = async (b: BufferSource) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", b)))
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
async function authorize(req: Request) {
  checkOrigin(req);
  if (await isAdmin()) return "admin";
  const expected = (env as unknown as { IMPORT_TOKEN_HASH?: string })
    .IMPORT_TOKEN_HASH;
  const token = req.headers.get("x-import-key") || "";
  if (!expected || token.length !== 64) throw new Error("FORBIDDEN");
  const hash = await hashBytes(new TextEncoder().encode(token));
  if (hash !== expected) throw new Error("FORBIDDEN");
  if (
    await db()
      .prepare("SELECT id FROM site_settings WHERE id=?")
      .bind("import-closed-" + hash.slice(0, 32))
      .first()
  )
    throw new Error("FORBIDDEN");
  return hash;
}
async function session(id: unknown) {
  if (typeof id !== "string" || !/^upload-[a-f0-9-]+$/.test(id))
    throw new Error("上传会话无效");
  const r = await db()
    .prepare("SELECT data FROM site_settings WHERE id=?")
    .bind(id)
    .first<{ data: string }>();
  if (!r) throw new Error("上传会话不存在");
  const s = JSON.parse(r.data);
  if (Date.now() - s.started > 86400000) throw new Error("上传会话过期");
  return s;
}
export async function POST(req: Request) {
  try {
    const auth = await authorize(req);
    if (!env.BUCKET) throw new Error("存储未绑定");
    const action = new URL(req.url).searchParams.get("action");
    if (action === "part") {
      const s = await session(req.headers.get("x-upload-session"));
      const n = Number(req.headers.get("x-part-number"));
      const size = Number(req.headers.get("content-length"));
      if (
        !Number.isInteger(n) ||
        n < 1 ||
        n > 100 ||
        !size ||
        size > 8 * 1024 * 1024
      )
        throw new Error("分片格式无效");
      const bytes = await req.arrayBuffer();
      if (bytes.byteLength !== size) throw new Error("分片传输不完整");
      if ((await hashBytes(bytes)) !== req.headers.get("x-part-sha256"))
        throw new Error("分片校验失败");
      if (n === 1) {
        const b = new Uint8Array(bytes),
          a = (x: number, y: number) => String.fromCharCode(...b.slice(x, y));
        const valid =
          s.ext === "pdf"
            ? a(0, 5) === "%PDF-"
            : s.ext === "docx" || s.ext === "pptx"
              ? a(0, 2) === "PK"
              : s.ext === "png"
                ? b[0] === 137 && a(1, 4) === "PNG"
                : s.ext === "jpg" || s.ext === "jpeg"
                  ? b[0] === 255 && b[1] === 216
                  : s.ext === "webp"
                    ? a(0, 4) === "RIFF" && a(8, 12) === "WEBP"
                    : s.ext === "gif"
                      ? a(0, 3) === "GIF"
                      : s.ext === "mp4"
                        ? a(4, 8) === "ftyp"
                        : b[0] === 26 && b[1] === 69;
        if (!valid) throw new Error("文件头与声明类型不符");
      }
      return Response.json(
        await env.BUCKET.resumeMultipartUpload(s.key, s.uploadId).uploadPart(
          n,
          bytes,
        ),
      );
    }
    const body: Record<string, any> = await req.json();
    if (action === "start") {
      const { title, mime, size, sha256 } = body;
      const ext =
        typeof title === "string" ? title.split(".").pop()?.toLowerCase() : "";
      if (
        typeof title !== "string" ||
        title.length > 200 ||
        !ext ||
        !mimeTypes[mime]?.includes(ext) ||
        !Number.isInteger(size) ||
        size <= 0 ||
        size > 200 * 1024 * 1024 ||
        typeof sha256 !== "string" ||
        !/^[a-f0-9]{64}$/.test(sha256)
      )
        throw new Error(
          "文件信息无效，支持图片、视频、PDF、DOCX、PPTX，单文件最多200MB",
        );
      const id = "import-" + sha256.slice(0, 32);
      const existing = await db()
        .prepare("SELECT data FROM media_assets WHERE id=? AND deleted=0")
        .bind(id)
        .first<{ data: string }>();
      if (existing) {
        const item = JSON.parse(existing.data);
        if (item.sha256 === sha256 && (await env.BUCKET.head(item.key)))
          return Response.json({ existing: item });
      }
      const key = `media/${id}.${ext}`;
      const upload = await env.BUCKET.createMultipartUpload(key, {
        httpMetadata: { contentType: mime },
      });
      const sid = "upload-" + crypto.randomUUID();
      await upsert("site_settings", {
        id: sid,
        status: "draft",
        sort: 0,
        deleted: 0,
        updated: new Date().toISOString(),
        internal: true,
        title: "文件上传会话",
        assetId: id,
        key,
        uploadId: upload.uploadId,
        mime,
        size,
        sha256,
        originalTitle: title,
        ext,
        started: Date.now(),
      }).run();
      return Response.json({ session: sid });
    }
    if (action === "complete") {
      const s = await session(body.session);
      if (
        !Array.isArray(body.parts) ||
        body.parts.length < 1 ||
        body.parts.length > 100 ||
        body.parts.some(
          (p: any, i: number) =>
            p.partNumber !== i + 1 || typeof p.etag !== "string",
        )
      )
        throw new Error("分片列表无效");
      await env.BUCKET.resumeMultipartUpload(s.key, s.uploadId).complete(
        body.parts,
      );
      const object = await env.BUCKET.head(s.key);
      if (!object || object.size !== s.size) {
        await env.BUCKET.delete(s.key);
        throw new Error("文件大小校验失败");
      }
      const item = {
        id: s.assetId,
        title: s.originalTitle,
        mime: s.mime,
        size: s.size,
        sha256: s.sha256,
        key: s.key,
        url: "/api/media/" + s.assetId,
        status: "draft",
        sort: 0,
        deleted: 0,
        updated: new Date().toISOString(),
      };
      await db().batch([
        upsert("media_assets", item),
        db().prepare("DELETE FROM site_settings WHERE id=?").bind(body.session),
      ]);
      return Response.json(item);
    }
    if (action === "abort") {
      const s = await session(body.session);
      await env.BUCKET.resumeMultipartUpload(s.key, s.uploadId).abort();
      await db()
        .prepare("DELETE FROM site_settings WHERE id=?")
        .bind(body.session)
        .run();
      return Response.json({ ok: true });
    }
    if (action === "project") {
      validateItem(body.item);
      if (
        !["活动策划", "美工设计", "视频剪辑"].includes(body.item.category || "")
      )
        throw new Error("本次导入分类无效");
      const existing = await db()
        .prepare("SELECT id FROM projects WHERE id=?")
        .bind(body.item.id)
        .first();
      if (!existing) await upsert("projects", body.item).run();
      return Response.json({
        ok: true,
        id: body.item.id,
        existing: !!existing,
      });
    }
    if (action === "finish") {
      if (auth === "admin") throw new Error("服务导入密钥才能关闭导入会话");
      await upsert("site_settings", {
        id: "import-closed-" + auth.slice(0, 32),
        title: "批量导入已结束",
        internal: true,
        status: "draft",
        sort: 0,
        deleted: 0,
        updated: new Date().toISOString(),
      }).run();
      return Response.json({ ok: true, closed: true });
    }
    throw new Error("不支持的操作");
  } catch (e) {
    return errorResponse(e);
  }
}
