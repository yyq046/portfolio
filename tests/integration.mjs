import assert from "node:assert/strict";
const base = process.env.TEST_BASE_URL || "http://127.0.0.1:5173";
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(base))
  throw new Error("Only loopback testing is allowed");
const report = [];
let cookie = "";
const created = [];
async function request(path, body, auth = true) {
  const r = await fetch(base + path, {
    method: body ? "POST" : "GET",
    headers: {
      ...(auth ? { cookie } : {}),
      ...(body ? { "content-type": "application/json", origin: base } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { r, data: await r.json() };
}
async function check(label, fn) {
  await fn();
  report.push(label);
  console.log("PASS", label);
}
await check("匿名用户不能读取管理数据", async () =>
  assert.equal((await request("/api/cms", null, false)).r.status, 403),
);
await check("匿名用户不能写入", async () =>
  assert.equal(
    (
      await request(
        "/api/cms",
        { action: "save", table: "projects", item: {} },
        false,
      )
    ).r.status,
    403,
  ),
);
const login = await fetch(base + "/signin-with-chatgpt?return_to=%2Fadmin", {
  redirect: "manual",
});
cookie = login.headers
  .getSetCookie()
  .map((x) => x.split(";")[0])
  .join("; ");
assert.ok(cookie, "local auth cookie");
await check("本地管理员登录并读取持久内容", async () => {
  const { r, data } = await request("/api/cms");
  assert.equal(r.status, 200);
  assert.ok(data.projects.length >= 1);
});
const id = "qa-" + Date.now();
const item = {
  id,
  title: "自动验收作品",
  status: "draft",
  sort: 0,
  deleted: 0,
  updated: new Date().toISOString(),
  category: "美工设计",
  blocks: [{ id: "b1", type: "text", text: "真实数据库测试" }],
};
await check("新增草稿并再次读取保留", async () => {
  assert.equal(
    (await request("/api/cms", { action: "save", table: "projects", item })).r
      .status,
    200,
  );
  created.push(["projects", id]);
  assert.equal(
    (await request("/api/cms")).data.projects.find((x) => x.id === id).title,
    item.title,
  );
});
await check("草稿详情对匿名用户返回404", async () =>
  assert.equal((await fetch(base + "/works/" + id)).status, 404),
);
await check("发布后公众能够访问作品", async () => {
  await request("/api/cms", {
    action: "publish",
    table: "projects",
    ids: [id],
  });
  assert.equal((await fetch(base + "/works/" + id)).status, 200);
});
await check("编辑作品与模块", async () => {
  await request("/api/cms", {
    action: "save",
    table: "projects",
    item: { ...item, status: "published", title: "已更新作品" },
  });
  assert.equal(
    (await request("/api/cms")).data.projects.find((x) => x.id === id).title,
    "已更新作品",
  );
});
await check("删除后不可公开访问且可以恢复", async () => {
  await request("/api/cms", { action: "trash", table: "projects", ids: [id] });
  assert.equal((await fetch(base + "/works/" + id)).status, 404);
  await request("/api/cms", {
    action: "restore",
    table: "projects",
    ids: [id],
  });
  assert.equal((await fetch(base + "/works/" + id)).status, 200);
});
await check("排序在再次请求后保留", async () => {
  const ids = (await request("/api/cms")).data.projects.map((x) => x.id);
  await request("/api/cms", {
    action: "reorder",
    table: "projects",
    ids: [...ids.filter((x) => x !== id), id],
  });
  assert.equal(
    (await request("/api/cms")).data.projects.find((x) => x.id === id).sort,
    ids.length - 1,
  );
});
await check("跨站写请求被拒绝", async () => {
  const r = await fetch(base + "/api/cms", {
    method: "POST",
    headers: {
      cookie,
      origin: "https://evil.example",
      "content-type": "application/json",
    },
    body: JSON.stringify({ action: "trash", table: "projects", ids: [id] }),
  });
  assert.equal(r.status, 403);
});
await check("拒绝伪造图片", async () => {
  const f = new FormData();
  f.append(
    "file",
    new File(["not an image"], "fake.png", { type: "image/png" }),
  );
  const r = await fetch(base + "/api/upload", {
    method: "POST",
    headers: { cookie, origin: base, "content-type": "image/png", "x-file-name": "qa.png" },
    body: f.get("file"),
  });
  assert.equal(r.status, 400);
});
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
  "base64",
);
let asset;
await check("图片上传到对象存储，未引用时不公开", async () => {
  const f = new FormData();
  f.append("file", new File([png], "qa.png", { type: "image/png" }));
  const r = await fetch(base + "/api/upload", {
    method: "POST",
    headers: { cookie, origin: base, "content-type": "image/png", "x-file-name": "qa.png" },
    body: f.get("file"),
  });
  assert.equal(r.status, 200);
  asset = await r.json();
  assert.equal((await fetch(base + asset.url)).status, 404);
  assert.equal(
    (await fetch(base + asset.url, { headers: { cookie } })).status,
    200,
  );
});
await check("公开作品引用后素材可见，引用中禁止删除", async () => {
  await request("/api/cms", {
    action: "save",
    table: "projects",
    item: { ...item, status: "published", cover: asset.url },
  });
  assert.equal((await fetch(base + asset.url)).status, 200);
  assert.equal(
    (await request("/api/media/" + asset.id, { action: "delete" })).r.status,
    400,
  );
});
await check("取消引用后可永久删除素材", async () => {
  await request("/api/cms", { action: "save", table: "projects", item });
  assert.equal(
    (await request("/api/media/" + asset.id, { action: "delete" })).r.status,
    200,
  );
});
await check("添加自媒体账号、内容与指标", async () => {
  for (const [table, extra] of [
    [
      "social_accounts",
      { followers: 10, metricsDate: "2026-11-26", platform: "小红书" },
    ],
    ["social_posts", { platform: "小红书", kind: "图文笔记" }],
  ]) {
    await request("/api/cms", {
      action: "save",
      table,
      item: { ...item, id: id + "-" + table, ...extra },
    });
    created.push([table, id + "-" + table]);
    const found = (await request("/api/cms")).data[table].find(
      (x) => x.id === id + "-" + table,
    );
    assert.ok(found);
    if (table === "social_accounts") assert.equal(found.followers, 10);
  }
});
await check("备份恢复拒绝非法格式", async () =>
  assert.equal(
    (
      await request("/api/cms", {
        action: "restore-backup",
        confirm: true,
        backup: { version: 2, data: {} },
      })
    ).r.status,
    400,
  ),
);
for (const [table, key] of created)
  await request("/api/cms", { action: "trash", table, ids: [key] });
console.log(JSON.stringify({ passed: report.length, checks: report }, null, 2));
