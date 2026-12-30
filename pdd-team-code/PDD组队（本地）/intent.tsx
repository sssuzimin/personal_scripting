import { Intent, Script } from "scripting"
import { runEngine, getIntentInput, notifyResult } from "./pdd"

async function main() {
  const text = getIntentInput()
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
