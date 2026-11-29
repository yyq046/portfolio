# PocketBay 运行配置

构建命令为 `npm run build`，启动命令为 `npm start`。启动器监听 `0.0.0.0`，读取平台分配的 `PORT`；本地未设置时使用 8787。

平台注入 `POCKETBAY_DATA_DIR` 时，启动器启用 PocketBay 身份提供方，并把本地 D1/R2 状态保存在该持久目录下的 `wrangler/`。启动时只应用未执行的本地表结构迁移，不访问远程 Cloudflare 数据库。没有此变量时保留 Cloudflare Access 运行方式。

## 登录和唯一管理员

按照 [PocketBay 用户系统手册](https://pocketbay.com/api/app-auth/instructions)，此部署只接受 PocketBay 网关提供的应用内用户身份。该提供方不能部署在允许绕过网关直接访问的服务器上。

平台用户系统需要在项目控制台启用；代码不能替代平台的开关。平台不提供邮箱，`ADMIN_EMAILS` 不用于 PocketBay 权限判断。将管理员登录后取得的应用内用户编号配置为运行环境变量 `POCKETBAY_ADMIN_ID`。只能绑定一个明确的编号，不自动认领第一个登录者，不按昵称或邮箱合并身份。

也可以在已批准的部署配置 `wrangler.jsonc` 的 `vars.POCKETBAY_ADMIN_ID` 中绑定明确指定的管理员。运行环境变量优先于该配置；显式设置为空字符串会撤销绑定。应用内用户编号不是登录凭据，但专属部署的编号不应混入通用源码模板。

尚未登录时返回 401；管理员尚未绑定或用户不匹配时返回 403。所有作品、媒体、静态资源和后台接口均受相同门禁保护。绑定前页面只提供登录/绑定提示，不能视为已完成网站上线或内容验收。

原有 Cloudflare Access 部署继续使用签名 JWT 和邮箱白名单。两套身份通过显式运行配置选择，客户端身份头不能切换提供方。

## HTTPS 反向代理

PocketBay 在网关终止 TLS，容器内部请求可能使用 HTTP。将实际应用与嵌入页面的 HTTPS origin 配置为 `POCKETBAY_ALLOWED_ORIGINS`（逗号分隔、无路径、无末尾斜杠），用于后台写入的来源校验。只接受配置中的精确来源，不接受通配符或客户端声明的转发来源。此设置不改变唯一管理员验证。环境变量优先于 Wrangler 部署配置。

## 数据和素材

源码中的迁移只创建结构，不包含现有网站的生产数据和 R2 原件。完整迁移还需要导入作品内容与素材，并验证详情、下载、视频和后台写入；不要把只通过启动检查的版本当成迁移完成。

## 验证

`node --test tests/cloudflare-access.mjs tests/pocketbay-auth.mjs`

此外需要执行 TypeScript 检查、生产构建，以及在隔离的临时持久目录中检查匿名请求、未绑定账户、其他账户和唯一管理员的响应。
