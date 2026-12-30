import { Intent, Script } from "scripting"
import { runEngine, notifyResult, hasAccessToken } from "./api"

function getIntentInput(): string {
  const parameter = Intent.shortcutParameter
  if (parameter?.type === "text") return parameter.value
  if (Intent.textsParameter?.length) return Intent.textsParameter.join("\n")
  return ""
}

async function main() {
  const text = getIntentInput()
  if (!hasAccessToken()) {
    Script.exit(Intent.text("未设置访问口令，请先打开脚本设置一次"))
    return
  }
  const report = await runEngine(text)
  if (report.shouldNotify) {
    await notifyResult(report.notifyTitle, report.notifyBody)
  }
  Script.exit(Intent.text(report.exitText))
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error)
  Script.exit(Intent.text(`脚本异常: ${message}`))
})
