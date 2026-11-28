# Cloudflare Workers 迁移与更新

此配置使用 Workers + D1 + R2 + Cloudflare Access，保留当前网站仅所有者可访问的范围。GitHub 仓库的可见性不改变。原 Sites 网站保留原部署，迁移成功后再使用新的访问地址。

## 当前状态

迁移代码已准备，Cloudflare 已授权，现有 D1 数据库 ID 已写入配置。此文档与 dry-run 只说明代码和部署配置，不代表素材迁移、Access 登录和线上功能已经验证完成。

绑定以 `wrangler.jsonc` 为唯一来源，沿用现有资源，不能为修复绑定问题重新创建资源：

- `DB`：`luo-portfolio-db`，ID `4e66bee3-9c1d-4ca9-b87e-2ee70ae1781d`。
- `BUCKET`：`luo-portfolio-media`。

## 初次设置

1. 使用 Node.js 22.13 以上，运行 `npm ci` 和 `npx wrangler login`。
2. 在控制台核对以上现有 D1 和 R2 资源以及当前账号的访问权限；不要删除或重建数据库、存储桶。
3. `npx wrangler d1 migrations apply DB --remote --config wrangler.jsonc` 只应用尚未执行的表结构迁移。已有内容不要重复导入；私有备份 `content.sql` 不得提交到 Git。
4. 使用 `node scripts/upload-cloudflare-media.mjs /本地私有目录/r2-manifest.json` 上传素材。脚本先核对全部文件 SHA-256，R2 存储桶保持私有。
5. `npm run test:cloudflare && npm run build:cloudflare && npm run deploy:cloudflare`。未配置身份验证时网站返回 503，所有页面和静态资源都不会公开。
6. 在 Cloudflare Zero Trust 启用 Access（可使用邮箱一次性验证码）。为这个 Worker 配置 **All traffic**，仅允许所有者邮箱。预览链接保持关闭。
7. 用 `wrangler secret put` 或控制台配置：`CF_ACCESS_TEAM_DOMAIN`（完整的 `https://团队名.cloudflareaccess.com`）、`CF_ACCESS_AUD`（应用 AUD 标签）、`ADMIN_EMAILS`（所有者邮箱）。这些配置不写入仓库。任何外部传入的旧 Sites 身份头均不会用于授权。
8. 通过 Access 登录，检查首页、15 个作品详情、封面、图片放大、文档下载、视频播放和拖动进度、后台创建/编辑/删除草稿及退出登录。匿名请求与未授权邮箱应被拦截。

## GitHub 自动部署

在 Cloudflare 的 Workers & Pages → `portfolio` → Settings → Builds 中连接 GitHub 的 `yyq046/portfolio`，授权此仓库即可。

| 配置 | 值 |
| --- | --- |
| 生产分支 | `main` |
| 根目录 | `/` |
| Node.js | `22` 或更高且满足 `package.json` |
| 构建命令 | `npm run build` |
| 部署命令 | `npm run deploy:cloudflare` |
| 自动部署 | 开启 |
| 非生产分支部署 | 初期关闭 |

Worker 名称必须与 `wrangler.jsonc` 的 `name` 一致；已按 GitHub 构建记录中连接的 Worker 对齐为 `portfolio`。自动构建使用锁文件安装依赖，运行时 Access 配置应保存在 Worker Secrets 中。部署命令会应用新增 D1 迁移，然后发布已构建代码，不会重新导入初始内容或覆盖素材。

构建部署令牌需要当前账号的 Workers Scripts 编辑、Workers R2 Storage 编辑、D1 编辑和 Account Settings 读取权限；其中 D1 编辑用于部署命令中的数据库迁移。令牌只保存在 Cloudflare 构建设置中，不写入 Git。

代码更新：提交到 `main` → Workers Builds 自动构建并发布。内容更新：在 `/admin` 编辑并保存即可，不需要重新部署。恢复旧代码可在 Cloudflare Deployments 中回滚；数据库和素材独立保存，回滚代码不会恢复它们。

## 本地验证

`npm run dev` 保留 Sites 的 loopback 模拟登录，只用于本地测试。`npm run dev:cloudflare` 使用正式 Access 校验，不接受模拟身份头。`npm run test:cloudflare` 验证 JWT 签名、发行方、受众、有效期、邮箱限制和伪造身份头拦截。生产资源不会被这些测试改写。

```sh
npm run build
npm run verify:cloudflare
npm run deploy:cloudflare -- --dry-run
```

`build` 与 `build:cloudflare` 使用同一配置，并自动检查生成配置中的绑定唯一性、资源 ID、Access 设置及部署重定向。`--dry-run` 跳过数据库迁移，仅运行 Wrangler 部署检查，不上传 Worker 或写入线上数据。

## 重复绑定故障

旧默认 `vite.config.ts` 内联声明了本地占位 `DB`、`BUCKET`。Cloudflare Vite 插件同时读取根目录 `wrangler.jsonc`，合并时拼接数组，导致 `dist/server/wrangler.json` 中出现两套同名绑定。`.wrangler/deploy/config.json` 只是指向该生成文件，不是额外绑定来源。

现已移除 Vite 内联资源绑定，默认 Vite/vinext 生产构建也转到 `vite.cloudflare.config.ts`。源配置仍由插件生成部署文件，不需要手动修改 `dist` 或删除重定向。部署脚本会在任何远程操作前复查生成配置。
