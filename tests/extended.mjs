import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const base = "http://127.0.0.1:5173";
const login = await fetch(base + "/signin-with-chatgpt?return_to=%2Fadmin", {
  redirect: "manual",
});
const cookie = login.headers
  .getSetCookie()
  .map((x) => x.split(";")[0])
  .join("; ");
const api = async (body) => {
  const r = await fetch(base + "/api/cms", {
    method: body ? "POST" : "GET",
    headers: {
      cookie,
      origin: base,
      ...(body ? { "content-type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, data: await r.json() };
};
const baseline = (await api()).data;
const checks = [];
const check = async (label, fn) => {
  await fn();
  checks.push(label);
  console.log("PASS", label);
};
await check("个人信息保存后重新读取，随后还原", async () => {
  const p = baseline.profiles.find((x) => x.id === "main");
  await api({
    action: "save",
    table: "profiles",
    item: { ...p, intro: "持久化验收测试" },
  });
  assert.equal(
    (await api()).data.profiles.find((x) => x.id === "main").intro,
    "持久化验收测试",
  );
  await api({ action: "save", table: "profiles", item: p });
});
await check("关闭示例后，作品详情对公众不可访问", async () => {
  const settings = baseline.site_settings.find((x) => x.id === "main");
  await api({
    action: "save",
    table: "site_settings",
    item: { ...settings, showSamples: false },
  });
  assert.equal((await fetch(base + "/works/green-frequency")).status, 404);
  await api({ action: "save", table: "site_settings", item: settings });
  assert.equal((await fetch(base + "/works/green-frequency")).status, 200);
});
await check("使用中的分类不能删除，重命名同步关联作品", async () => {
  const cat = baseline.categories.find((x) => x.title === "美工设计");
  assert.equal(
    (await api({ action: "trash", table: "categories", ids: [cat.id] })).status,
    400,
  );
  await api({
    action: "save",
    table: "categories",
    item: { ...cat, title: "视觉设计验收" },
  });
  assert.equal(
    (await api()).data.projects.find((x) => x.id === "ordinary-observations")
      .category,
    "视觉设计验收",
  );
  await api({ action: "save", table: "categories", item: cat });
});
let pdf = "%PDF-1.4\n";
const objects = [
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R >>",
  "<< /Length 0 >>\nstream\n\nendstream",
];
const offsets = [0];
objects.forEach((x, i) => {
  offsets.push(Buffer.byteLength(pdf));
  pdf += `${i + 1} 0 obj\n${x}\nendobj\n`;
});
const start = Buffer.byteLength(pdf);
pdf +=
  "xref\n0 5\n0000000000 65535 f \n" +
  offsets
    .slice(1)
    .map((x) => String(x).padStart(10, "0") + " 00000 n \n")
    .join("") +
  `trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
for (const [name, type, bytes] of [
  ["qa.pdf", "application/pdf", Buffer.from(pdf)],
  ["qa.mp4", "video/mp4", await readFile("work/test-fixtures/flower.mp4")],
])
  await check(name + " 上传、下载字节一致与分段读取", async () => {
    const f = new FormData();
    f.append("file", new File([bytes], name, { type }));
    const up = await fetch(base + "/api/upload", {
      method: "POST",
      headers: {
        cookie,
        origin: base,
        "content-type": type,
        "x-file-name": name,
      },
      body: bytes,
    });
    assert.equal(up.status, 200);
    const a = await up.json();
    const r = await fetch(base + a.url, { headers: { cookie } });
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("content-type"), type);
    assert.deepEqual(Buffer.from(await r.arrayBuffer()), bytes);
    const partial = await fetch(base + a.url, {
      headers: { cookie, range: "bytes=0-15" },
    });
    assert.equal(partial.status, 206);
    assert.equal((await partial.arrayBuffer()).byteLength, 16);
    await fetch(base + a.url, {
      method: "POST",
      headers: { cookie, origin: base, "content-type": "application/json" },
      body: JSON.stringify({ action: "delete" }),
    });
  });
await check("合法备份覆盖恢复并保留作品", async () => {
  const backup = { version: 1, data: (await api()).data };
  assert.equal(
    (await api({ action: "restore-backup", backup, confirm: true })).status,
    200,
  );
  assert.equal((await api()).data.projects.length, backup.data.projects.length);
});
await check("退出后管理请求无权限", async () => {
  const out = await fetch(base + "/signout-with-chatgpt?return_to=%2Fadmin", {
    headers: { cookie },
    redirect: "manual",
  });
  assert.ok(out.headers.getSetCookie().length);
  assert.equal((await fetch(base + "/api/cms")).status, 403);
});
console.log(JSON.stringify({ passed: checks.length, checks }, null, 2));
