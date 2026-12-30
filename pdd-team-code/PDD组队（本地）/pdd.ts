import { Notification, Intent } from "scripting"
import { CODE_LENGTH, submitOneCode } from "./pdd-core.js"

// 调试用：非空时直接使用此值跳过快捷指令读取，正式部署前清空
const DEBUG_TEAM_CODE = ""

type SiteStatus =
  | "success"
  | "businessFail"
  | "clientError"
  | "serverTransient"
  | "timeout"
  | "network"
  | "parse"
  | "preflight"
  | "retryExhausted"
  | "exception"

type SiteResult = {
  siteName: string
  ok: boolean
  status: SiteStatus
  message: string
  httpStatus: number | null
  attempts: number
}

type CodeResult = {
  code: string
  sites: SiteResult[]
}

type EngineReport = {
  exitText: string
  notifyTitle: string
  notifyBody: string
  shouldNotify: boolean
}

function parseCodes(input: string): { codes: string[]; ignoredTailLength: number } {
  const digits = String(input ?? "").trim().replace(/\D/g, "")
  const completeLength = digits.length - (digits.length % CODE_LENGTH)
  const pattern = new RegExp(`.{${CODE_LENGTH}}`, "g")
  const codes = digits.slice(0, completeLength).match(pattern) ?? []
  return {
    codes,
    ignoredTailLength: digits.length % CODE_LENGTH,
  }
}

function getStatusLabel(result: SiteResult): string {
  switch (result.status) {
    case "timeout":
      return "超时"
    case "network":
      return "网络错"
    case "parse":
      return "格式错"
    case "preflight":
      return "前置失败"
    case "retryExhausted":
      return result.message
    case "clientError":
    case "serverTransient":
      return result.message
    default:
      return result.message
  }
}

function formatSiteResult(result: SiteResult): string {
  if (result.ok) return "✅"
  return getStatusLabel(result)
}

function reportResults(results: CodeResult[], ignoredTailLength: number): Pick<EngineReport, "exitText" | "notifyTitle" | "notifyBody"> {
  const detailLines = results.map((result) => {
    const siteText = result.sites.map(formatSiteResult).join(" / ")
    return `${result.code} ${siteText}`
  })

  // 组级摘要：任一站点成功即视为该组已备份成功
  const successGroups = results.filter((result) => result.sites.some((site) => site.ok)).length
  const failGroups = results.length - successGroups
  const summaryLine = failGroups === 0
    ? `共${results.length}组 · 全部成功`
    : `共${results.length}组 · ${successGroups}成功 ${failGroups}失败`

  const exitParts = [summaryLine, ...detailLines]
  if (ignoredTailLength > 0) {
    exitParts.push(`(忽略${ignoredTailLength}位)`)
  }

  const bodyParts = [...detailLines]
  if (ignoredTailLength > 0) {
    bodyParts.push(`(忽略${ignoredTailLength}位)`)
  }

  return {
    exitText: exitParts.join("\n"),
    notifyTitle: summaryLine,
    notifyBody: bodyParts.join("\n"),
  }
}

export function getIntentInput(): string {
  if (DEBUG_TEAM_CODE) return DEBUG_TEAM_CODE
  const parameter = Intent.shortcutParameter
  if (parameter?.type === "text") return parameter.value
  if (Intent.textsParameter?.length) return Intent.textsParameter.join("\n")
  return ""
}

export async function notifyResult(title: string, body: string): Promise<void> {
  try {
    await Notification.schedule({
      title,
      subtitle: "",
      body,
    })
  } catch (error) {
    console.log(`通知发送失败：${error instanceof Error ? error.message : String(error)}`)
  }
}

export async function runEngine(text: string): Promise<EngineReport> {
  if (text.trim() === "") {
    return { exitText: "未输入组队码", notifyTitle: "", notifyBody: "", shouldNotify: false }
  }

  const { codes, ignoredTailLength } = parseCodes(text)
  if (codes.length === 0) {
    const suffix = ignoredTailLength > 0 ? `（输入有 ${ignoredTailLength} 位非整组数字）` : ""
    return { exitText: `未识别到 ${CODE_LENGTH} 位组队码${suffix}`, notifyTitle: "", notifyBody: "", shouldNotify: false }
  }

  const results: CodeResult[] = []
  for (const code of codes) {
    results.push(await submitOneCode(code) as CodeResult)
  }

  const { exitText, notifyTitle, notifyBody } = reportResults(results, ignoredTailLength)
  return { exitText, notifyTitle, notifyBody, shouldNotify: true }
}

export { CODE_LENGTH }
