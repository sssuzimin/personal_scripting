# personal_scripting

个人 Scripting 脚本与配套 Cloudflare Worker。

## 目录

- `pdd-team-code/`：拼多多组队码提交项目
  - `PDD组队（本地）/`：本机直接提交的 Scripting 脚本
  - `PDD组队（云端）/`：通过 Cloudflare Worker 提交的 Scripting 脚本
  - `cloudflare-worker/`：Worker 入口
  - `wrangler.toml`：Cloudflare Workers 配置

## 约定

- 仓库根目录按项目分目录，每个项目下再放具体脚本或 Worker。
- Scripting 脚本通过 GitHub 远程资源更新，不在本仓库保存 Worker 访问口令。
- `pdd-team-code/PDD组队（本地）/pdd-core.js` 是站点列表和提交逻辑的唯一源文件。
