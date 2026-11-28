import {
  checkOrigin,
  requireAdmin,
  getContent,
  seedContent,
  validTable,
  validateItem,
  upsert,
  db,
  errorResponse,
} from "../../../lib/server";
import { tables } from "../../../lib/model";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    await requireAdmin();
    return Response.json(await getContent(true), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
export async function POST(req: Request) {
  try {
    checkOrigin(req);
    await requireAdmin();
    const body: any = await req.json();
    const { action, table, item, ids } = body;
    if (action === "initialize") {
      await seedContent();
      return Response.json({ ok: true });
    }
    if (action === "restore-backup") {
      if (
        body.confirm !== true ||
        body.backup?.version !== 1 ||
        !body.backup?.data
      )
        throw new Error("备份格式无效或未确认覆盖");
      const statements = [];
      for (const t of tables) {
        if (
          !Array.isArray(body.backup.data[t]) ||
          body.backup.data[t].length > 2000
        )
          throw new Error("备份数据格式无效");
        const ids = new Set();
        for (const v of body.backup.data[t]) {
          validateItem(v);
          if (ids.has(v.id)) throw new Error("备份包含重复编号");
          ids.add(v.id);
        }
      }
      for (const t of tables) {
        if (t === "media_assets") continue;
        statements.push(db().prepare(`DELETE FROM ${t}`));
        for (const v of body.backup.data[t]) statements.push(upsert(t, v));
      }
      if (statements.length > 2000) throw new Error("备份过大，请拆分导入");
      await db().batch(statements);
      return Response.json({ ok: true });
    }
    if (!validTable(table) || table === "media_assets")
      throw new Error("不支持的内容类型");
    if (action === "save") {
      validateItem(item);
      if (table === "categories" && item.title) {
        const previous = await db()
          .prepare("SELECT data FROM categories WHERE id=?")
          .bind(item.id)
          .first<any>();
        if (previous) {
          const old = JSON.parse(previous.data).title;
          const all = await getContent(true);
          const updates = tables.flatMap((t) =>
            all[t]
              .filter((x) => x.category === old)
              .map((x) => upsert(t, { ...x, category: item.title })),
          );
          await db().batch([upsert(table, item), ...updates]);
          return Response.json({ ok: true });
        }
      }
      await upsert(table, item).run();
    } else if (
      ["trash", "restore", "publish", "unpublish", "reorder"].includes(action)
    ) {
      if (
        !Array.isArray(ids) ||
        ids.length > 500 ||
        ids.some((id: any) => typeof id !== "string")
      )
        throw new Error("无效的记录列表");
      if (action === "trash" && table === "categories") {
        const all = await getContent(true);
        for (const cat of all.categories.filter((x) => ids.includes(x.id)))
          if (
            tables.some((t) =>
              all[t].some((x) => !x.deleted && x.category === cat.title),
            )
          )
            throw new Error("分类仍被内容使用，请先调整关联作品");
      }
      await db().batch(
        ids.map((id: string, i: number) => {
          const field =
            action === "reorder"
              ? "sort"
              : action === "trash" || action === "restore"
                ? "deleted"
                : "status";
          const value =
            action === "reorder"
              ? i
              : action === "trash"
                ? 1
                : action === "restore"
                  ? 0
                  : action === "publish"
                    ? "published"
                    : "draft";
          return db()
            .prepare(`UPDATE ${table} SET ${field}=?,updated=? WHERE id=?`)
            .bind(value, new Date().toISOString(), id);
        }),
      );
    } else throw new Error("不支持的操作");
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
