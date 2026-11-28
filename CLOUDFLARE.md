# Cloudflare Workers 迁移与更新

此配置使用 Workers + D1 + R2 + Cloudflare Access，保留当前网站仅所有者可访问的范围。GitHub 仓库的可见性不改变。原 Sites 网站保留原部署，迁移成功后再使用新的访问地址。

## 当前状态

迁移代码已准备；需要 Cloudflare 账号授权后创建资源、配置 Access、导入数据并连接 Workers Builds。本文件不是已完成部署的声明。`wrangler.jsonc` 中全零的数据库 ID 必须替换为创建结果。

## 初次设置

1. 使用 Node.js 22.13 以上，运行 `npm ci` 和 `npx wrangler login`。
2. 创建独立资源：`npx wrangler d1 create luo-portfolio-db`、`npx wrangler r2 bucket create luo-portfolio-media`。将实际 D1 ID 写入 `wrangler.jsonc`。
3. `npx wrangler d1 migrations apply DB --remote --config wrangler.jsonc` 初始化表结构。确认新数据库为空后，导入私有备份 `content.sql`。备份不得提交到 Git。
4. 使用 `node scripts/upload-cloudflare-media.mjs /本地私有目录/r2-manifest.json` 上传素材。脚本先核对全部文件 SHA-256，R2 存储桶保持私有。
5. `npm run test:cloudflare && npm run build:cloudflare && npm run deploy:cloudflare`。未配置身份验证时网站返回 503，所有页面和静态资源都不会公开。
6. 在 Cloudflare Zero Trust 启用 Access（可使用邮箱一次性验证码）。为这个 Worker 配置 **All traffic**，仅允许所有者邮箱。预览链接保持关闭。
7. 用 `wrangler secret put` 或控制台配置：`CF_ACCESS_TEAM_DOMAIN`（完整的 `https://团队名.cloudflareaccess.com`）、`CF_ACCESS_AUD`（应用 AUD 标签）、`ADMIN_EMAILS`（所有者邮箱）。这些配置不写入仓库。任何外部传入的旧 Sites 身份头均不会用于授权。
8. 通过 Access 登录，检查首页、15 个作品详情、封面、图片放大、文档下载、视频播放和拖动进度、后台创建/编辑/删除草稿及退出登录。匿名请求与未授权邮箱应被拦截。

## GitHub 自动部署

在 Cloudflare 的 Workers & Pages → `luo-xiaotong-portfolio` → Settings → Builds 中连接 GitHub 的 `yyq046/portfolio`，授权此仓库即可。

| 配置 | 值 |
| --- | --- |
| 生产分支 | `main` |
| 根目录 | `/` |
| Node.js | `22` 或更高且满足 `package.json` |
| 构建命令 | `npm run test:cloudflare && npm run build:cloudflare` |
| 部署命令 | `npm run deploy:cloudflare` |
| 自动部署 | 开启 |
| 非生产分支部署 | 初期关闭 |

Worker 名称必须与 `wrangler.jsonc` 的 `name` 一致。自动构建使用锁文件安装依赖，运行时 Access 配置应保存在 Worker Secrets 中。部署命令会应用新增 D1 迁移，然后发布已构建代码，不会重新导入初始内容或覆盖素材。

代码更新：提交到 `main` → Workers Builds 自动构建并发布。内容更新：在 `/admin` 编辑并保存即可，不需要重新部署。恢复旧代码可在 Cloudflare Deployments 中回滚；数据库和素材独立保存，回滚代码不会恢复它们。

## 本地验证

`npm run dev` 保留 Sites 的 loopback 模拟登录，只用于本地测试。`npm run dev:cloudflare` 使用正式 Access 校验，不接受模拟身份头。`npm run test:cloudflare` 验证 JWT 签名、发行方、受众、有效期、邮箱限制和伪造身份头拦截。生产资源不会被这些测试改写。
