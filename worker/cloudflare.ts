import handler from "./index";
import { authorizePrivateRequest } from "../lib/cloudflare-access.mjs";

// This entrypoint is only used by the standalone Cloudflare deployment.
// Static assets also pass through this gate; a missing Access setup fails closed.
export default {
  async fetch(request: Request, env: Cloudflare.Env, ctx: Parameters<typeof handler.fetch>[2]) {
    let user;
    try {
      user = await authorizePrivateRequest(request, env);
    } catch {
      return new Response("网站访问验证尚未配置，请联系管理员。", {
        status: 503, headers: { "Cache-Control": "no-store" },
      });
    }
    if (!user) {
      return new Response("请通过 Cloudflare Access 使用授权邮箱登录。", {
        status: 403, headers: { "Cache-Control": "no-store" },
      });
    }
    const url = new URL(request.url);
    if (url.pathname === "/signin-with-chatgpt") {
      return Response.redirect(new URL("/admin", url).href, 302);
    }
    if (url.pathname === "/signout-with-chatgpt") {
      return Response.redirect(new URL("/cdn-cgi/access/logout", url).href, 302);
    }
    const headers = new Headers(request.headers);
    for (const key of [...headers.keys()]) {
      if (key.startsWith("oai-authenticated-user-")) headers.delete(key);
    }
    const safeRequest = new Request(request, { headers });
    const response = url.pathname.startsWith("/assets/") || url.pathname.startsWith("/_next/static/") || url.pathname === "/favicon.svg"
      ? await env.ASSETS.fetch(safeRequest)
      : await handler.fetch(safeRequest, env, ctx);
    const result = new Response(response.body, response);
    result.headers.set("Cache-Control", "private, no-store");
    return result;
  },
};
