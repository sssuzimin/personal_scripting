# pdd-team-code

拼多多组队码提交项目，包含本机 Scripting 脚本、云端 Scripting 脚本和 Cloudflare Worker。

## Scripting 远程资源

- 本机：`https://github.com/sssuzimin/personal_scripting/tree/main/pdd-team-code/PDD组队（本地）`
- 云端：`https://github.com/sssuzimin/personal_scripting/tree/main/pdd-team-code/PDD组队（云端）`
- 两个 `script.json` 的 `remoteResource.hash` 由 Scripting App 生成并用于本机绑定，修改脚本时保留该字段，不要手工改写。
- Scripting 的自动检查周期当前为 1800 秒（30 分钟）；也可在 App 的“远程脚本更新”页手动“立即更新”。

## 站点配置

- 站点列表和提交引擎在 `PDD组队（本地）/pdd-core.js`。
- 当前启用：`站点1`、`站点5`、`站点6`（fudai.y1g.cc）。
- 已停用：`站点2`、`站点3`、`站点4`。
- 新增站点时只修改 `pdd-core.js`，提交后 Scripting 远程更新和 Workers Builds 会分别更新两端。

## Cloudflare Worker

- Worker 名称：`pdd-team-code`
- 入口：`cloudflare-worker/worker.js`
- Cloudflare Workers Builds 已连接本仓库的 `main` 分支。
- 根目录：`pdd-team-code`
- 构建命令：`node --check cloudflare-worker/worker.js`
- 部署命令：`npx wrangler@4 deploy`
- 访问口令保存在 Cloudflare Secret `ACCESS_TOKEN`，不写入仓库。
- 云端 Scripting 的访问口令保存在设备 Keychain，首次打开脚本时输入一次。
