import { Notification } from "scripting"

// ========== 配置区域 ==========
// 组队码位数：拼多多官方调整位数时，只改这一个值即可（例如 8 或 9）
const CODE_LENGTH = 9
export const API_BASE = "https://pdd-team-code.suzimin.workers.dev"
const ACCESS_TOKEN_KEY = "pdd.team-code.access-token"
const REQUEST_TIMEOUT_MS = 60000
// ==============================

export function hasAccessToken(): boolean {
  return Boolean((Keychain.get(ACCESS_TOKEN_KEY) ?? "").trim())
}

export function setAccessToken(token: string): boolean {
  const value = token.trim()
  if (!value) return false
  return Keychain.set(ACCESS_TOKEN_KEY, value, {
    accessibility: "first_unlock_this_device",
    synchronizable: false,
  })
}

export function clearAccessToken(): boolean {
  return Keychain.remove(ACCESS_TOKEN_KEY)
}

export type SiteResult = {
  siteName: string
  ok: boolean
  status?: string
  message?: string
  httpStatus?: number | null
  attempts?: number
}

export type SubmitResponse = {
  ok: boolean
  code?: string
  error?: string
  sites?: SiteResult[]
}

export type EngineReport = {
  exitText: string
  notifyTitle: string
  notifyBody: string
  shouldNotify: boolean
}

type CodeOutcome = {
  code: string
  sites: SiteResult[]
  error?: string
}

export function splitCodes(input: string): { codes: string[]; tailLength: number } {
  const digits = String(input ?? "").trim().replace(/\D/g, "")
  const completeLength = digits.length - (digits.length % CODE_LENGTH)
  const pattern = new RegExp(`.{${CODE_LENGTH}}`, "g")
  return {
    codes: digits.slice(0, completeLength).match(pattern) ?? [],
    tailLength: digits.length % CODE_LENGTH,
  }
}

async function submitCode(code: string): Promise<SubmitResponse> {
  const accessToken = (Keychain.get(ACCESS_TOKEN_KEY) ?? "").trim()
  if (!accessToken) return { ok: false, error: "未设置访问口令，请先打开脚本设置一次" }
  const url = `${API_BASE}/api/submit?token=${encodeURIComponent(accessToken)}`
  const controller: any = new (globalThis as any).AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    const response: any = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify({ code, codeLength: CODE_LENGTH }),
      signal: controller.signal,
    })
    const text = await response.text()
    let data: SubmitResponse | null = null
    try {
      data = JSON.parse(text)
    } catch {
      // 非 JSON 响应（例如 403 纯文本）
    }
    if (!data || typeof data !== "object") {
      const detail = text.replace(/\s+/g, " ").trim()
      return {
        ok: false,
        error: detail ? `接口返回异常（HTTP ${response.status}）：${detail}` : `接口返回异常（HTTP ${response.status}）`,
      }
    }
    return data
  } catch (error: any) {
    const isAbort = error?.name === "AbortError"
    const message = isAbort ? "请求超时（60 秒）" : (error?.message ?? String(error))
    return { ok: false, error: `网络请求失败：${message}` }
  } finally {
    clearTimeout(timer)
  }
}

function shortText(value: unknown, maxLength = 48): string {
  const text = String(value ?? "").replace(/\s+/g, " ").trim()
  return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text
}

function formatSiteResult(site: SiteResult): string {
  if (site.ok) return "✅"
  switch (site.status) {
    case "timeout":
      return "超时"
    case "network":
      return "网络错"
    case "parse":
      return "格式错"
    case "preflight":
      return "前置失败"
    default:
      return shortText(site.message || site.status || "失败")
  }
}

function buildReport(outcomes: CodeOutcome[]): EngineReport {
  const detailLines = outcomes.map((outcome) => {
    if (outcome.error) return `${outcome.code} ${shortText(outcome.error, 60)}`
    const siteText = outcome.sites
      .map((site) => `${site.siteName}${formatSiteResult(site)}`)
      .join(" / ")
    return `${outcome.code} ${siteText || "无站点结果"}`
  })

  const successGroups = outcomes.filter((outcome) => outcome.sites.some((site) => site.ok)).length
  const failGroups = outcomes.length - successGroups
  const summaryLine = failGroups === 0
    ? `共${outcomes.length}组 · 全部提交成功`
    : `共${outcomes.length}组 · ${successGroups}成功 ${failGroups}失败`

  return {
    exitText: [summaryLine, ...detailLines].join("\n"),
    notifyTitle: summaryLine,
    notifyBody: detailLines.join("\n"),
    shouldNotify: true,
  }
}

function noNotify(message: string): EngineReport {
  return { exitText: message, notifyTitle: "", notifyBody: "", shouldNotify: false }
}

export async function runEngine(codeText: string): Promise<EngineReport> {
  const rawText = String(codeText ?? "").trim()
  if (rawText === "") return noNotify("未输入组队码")
  if (!hasAccessToken()) return noNotify("未设置访问口令，请先打开脚本设置一次")

  const { codes, tailLength } = splitCodes(rawText)
  if (codes.length === 0) {
    const suffix = tailLength > 0 ? `（输入了 ${tailLength} 位数字，不足 ${CODE_LENGTH} 位）` : ""
    return noNotify(`未识别到 ${CODE_LENGTH} 位组队码${suffix}`)
  }
  // 避免把位数不匹配的输入截断后提交错误组队码
  if (tailLength > 0) {
    return noNotify(`组队码位数不匹配：按 ${CODE_LENGTH} 位切分后多出 ${tailLength} 位，请检查输入或脚本里的 CODE_LENGTH`)
  }

  const outcomes: CodeOutcome[] = []
  for (const code of codes) {
    const response = await submitCode(code)
    if (!response.ok) {
      outcomes.push({ code, sites: [], error: response.error || "提交失败" })
    } else {
      outcomes.push({ code, sites: response.sites ?? [] })
    }
  }

  return buildReport(outcomes)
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

export { CODE_LENGTH }
