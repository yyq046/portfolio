import {
  getChatGPTUser,
  chatGPTSignInPath,
  chatGPTSignOutPath,
} from "../chatgpt-auth";
import { getContent, isAdmin } from "../../lib/server";
import Admin from "./panel";
import { env } from "cloudflare:workers";
export const dynamic = "force-dynamic";
export default async function Page() {
  const user = await getChatGPTUser();
  if (!user)
    return (
      <main className="admin-login">
        <a className="wordmark" href="/">
          LXT®
        </a>
        <p className="eyebrow">PERSONAL ARCHIVE / CONTENT STUDIO</p>
        <h1>创意，持续更新。</h1>
        <p>登录管理后台，整理作品与灵感。</p>
        <a
          className="button lime"
          href={chatGPTSignInPath("/admin")}
          target="_top"
        >
          {env.AUTH_PROVIDER === "cloudflare-access" ? "使用邮箱安全登录" : "使用 ChatGPT 安全登录"}
        </a>
        <a className="underlink" href="/">
          返回作品集
        </a>
      </main>
    );
  if (!(await isAdmin()))
    return (
      <main className="admin-login">
        <h1>此账号没有管理权限</h1>
        <p>请使用已配置的管理员邮箱登录。所有管理写入接口均会检查账号权限。</p>
        <a
          className="button lime"
          href={chatGPTSignOutPath("/admin")}
          target="_top"
        >
          退出并切换账号
        </a>
        <a href="/">返回作品集</a>
      </main>
    );
  return <Admin initial={await getContent(true)} user={user.displayName} />;
}
