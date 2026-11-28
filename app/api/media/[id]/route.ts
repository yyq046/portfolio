import { env } from "cloudflare:workers";
import {
  db,
  getContent,
  isAdmin,
  requireAdmin,
  checkOrigin,
  errorResponse,
  upsert,
} from "../../../../lib/server";
export const dynamic = "force-dynamic";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const row = await db()
    .prepare("SELECT * FROM media_assets WHERE id=? AND deleted=0")
    .bind(id)
    .first<any>();
  if (!row) return new Response("文件不存在", { status: 404 });
  const asset = JSON.parse(row.data);
  const admin = await isAdmin();
  if (!admin) {
    const c = await getContent(false);
    if (
      !Object.values(c)
        .flat()
        .some((x) => JSON.stringify(x).includes("/api/media/" + id))
    )
      return new Response("文件未公开", { status: 404 });
  }
  const object = await env.BUCKET?.get(asset.key, { range: req.headers });
  if (!object) return new Response("文件不存在", { status: 404 });
  const h = new Headers({
    "Content-Type": asset.mime,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store",
    "Accept-Ranges": "bytes",
    "Content-Security-Policy":
      "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  });
  h.set(
    "Content-Disposition",
    `${asset.mime.includes("officedocument") ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(asset.title)}`,
  );
  if (req.headers.has("range") && object.range && "offset" in object.range) {
    const r = object.range as { offset: number; length: number };
    h.set(
      "Content-Range",
      `bytes ${r.offset}-${r.offset + r.length - 1}/${object.size}`,
    );
    h.set("Content-Length", String(r.length));
    return new Response(object.body, { status: 206, headers: h });
  }
  h.set("Content-Length", String(object.size));
  return new Response(object.body, { headers: h });
}
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    checkOrigin(req);
    await requireAdmin();
    const { id } = await params;
    const body: any = await req.json();
    const row = await db()
      .prepare("SELECT * FROM media_assets WHERE id=?")
      .bind(id)
      .first<any>();
    if (!row) throw new Error("素材不存在");
    const item = { ...JSON.parse(row.data), ...row };
    delete item.data;
    const c = await getContent(true);
    if (body.action === "delete") {
      if (
        Object.entries(c).some(
          ([t, a]) =>
            t !== "media_assets" &&
            a.some((x) => JSON.stringify(x).includes("/api/media/" + id)),
        )
      )
        throw new Error("素材被内容引用，请先移除关联内容（包括草稿与回收站）");
      await env.BUCKET?.delete(item.key);
      await db().prepare("DELETE FROM media_assets WHERE id=?").bind(id).run();
    } else if (body.action === "rename") {
      if (typeof body.title !== "string" || !body.title.trim())
        throw new Error("名称不能为空");
      await upsert("media_assets", {
        ...item,
        title: body.title.slice(0, 200),
      }).run();
    } else throw new Error("无效操作");
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
