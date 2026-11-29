// PocketBay's gateway supplies these headers after authenticating the request.
// Enable this provider only behind that gateway; never infer it from a header.
export function pocketBayIdentity(headers, env) {
  if (env.AUTH_PROVIDER !== "pocketbay") return null;
  const userId = headers.get("x-pocketbay-user");
  if (!userId || !/^[A-Za-z0-9_-]{1,192}$/.test(userId) || !headers.get("x-pocketbay-auth")) return null;
  let name = "";
  try { name = decodeURIComponent(headers.get("x-pocketbay-name") || ""); } catch {}
  return { userId, displayName: name || userId, fullName: name || null, email: "" };
}

export function pocketBayAdmin(user, env) {
  const owner = String(env.POCKETBAY_ADMIN_ID || "").trim();
  return env.AUTH_PROVIDER === "pocketbay" && !!owner && !!user && user.userId === owner;
}

const escapeHtml = (value) => value.replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);

export function pocketBayAccessResponse(user, env) {
  const unbound = !String(env.POCKETBAY_ADMIN_ID || "").trim();
  const title = !user ? "请先登录" : unbound ? "等待绑定管理员" : "暂无访问权限";
  const description = !user
    ? "请通过 PocketBay 用户系统登录后，再访问这份作品集。"
    : unbound ? "作品与后台暂未开放。请将以下用户编号提供给网站配置人员，以绑定唯一管理员。"
    : "这份作品集仅向已绑定的管理员开放，请使用授权账号访问。";
  const identity = user && unbound
    ? `<p>你的应用内用户编号</p><code>${escapeHtml(user.userId)}</code>` : "";
  return new Response(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · 罗晓彤作品集</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f2f0e6;color:#243c29;font:17px/1.8 system-ui,sans-serif}main{max-width:560px;padding:40px}h1{font-size:30px}code{display:block;padding:16px;background:#fff;border-radius:8px;overflow-wrap:anywhere;user-select:all}a{color:inherit}</style><main><p>LXT · CREATIVE PORTFOLIO</p><h1>${title}</h1><p>${description}</p>${identity}<p><a href="/">重新检查</a> · <a href="/.pocketbay/user">查看登录状态</a></p></main></html>`, {
    status: user ? 403 : 401,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" },
  });
}

export function pocketBaySignOutResponse() {
  return new Response(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>退出登录</title><body><p id="status">正在退出登录…</p><noscript><form action="/.pocketbay/logout" method="post"><button>退出登录</button></form></noscript><script>fetch('/.pocketbay/logout',{method:'POST',credentials:'same-origin'}).then(r=>{if(!r.ok)throw new Error();location.replace('/')}).catch(()=>{document.getElementById('status').textContent='退出失败，请刷新页面重试。'})</script></body></html>`, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" },
  });
}
