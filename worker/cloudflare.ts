import handler from "./index";
import { authorizePrivateRequest } from "../lib/cloudflare-access.mjs";
import { pocketBayIdentity, pocketBayAdmin, pocketBayAccessResponse, pocketBaySignOutResponse } from "../lib/pocketbay-auth.mjs";

// Static assets and application routes share the same private access gate.
export default {
  async fetch(request: Request, env: Cloudflare.Env, ctx: Parameters<typeof handler.fetch>[2]) {
    if (env.AUTH_PROVIDER === "pocketbay") {
      const user = pocketBayIdentity(request.headers, env);
      if (!pocketBayAdmin(user, env)) return pocketBayAccessResponse(user, env);
    } else {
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
    }
    const url = new URL(request.url);
    if (url.pathname === "/signin-with-chatgpt") {
      return Response.redirect(new URL("/admin", url).href, 302);
    }
    if (url.pathname === "/signout-with-chatgpt") {
      if (env.AUTH_PROVIDER === "pocketbay") return pocketBaySignOutResponse();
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
