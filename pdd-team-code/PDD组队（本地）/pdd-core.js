// Shared PDD submission core.
// This file is the single source of truth for site configs and submission adapters.

// 组队码位数
const CODE_LENGTH = 9
const CODE_LENGTH_MIN = 4
const CODE_LENGTH_MAX = 32

const TIMEOUT_MS = 5000
const MAX_ATTEMPTS = 2
const BACKOFF_BASE_MS = 300
const BACKOFF_JITTER_MS = 200
const UA_MOBILE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
const ACCEPT_LANG = "zh-CN,zh;q=0.9,en;q=0.8"

// 新增同架构站点：复制对应 kind 的配置即可自动生效。
// publisher：前端本地 publisher_token + POST JSON；token：先取服务端 token 再提交；form：表单 POST。
const SITES = [
  {
    name: "站点1",
    kind: "publisher",
    homeUrl: "https://pdd.xxs666.cn/pdd.html",
    submitUrl: "https://pdd.xxs666.cn/api/codes",
    extraHeaders: {
      "Origin": "https://pdd.xxs666.cn",
      "Referer": "https://pdd.xxs666.cn/pdd.html",
      "Accept": "application/json, text/plain, */*",
    },
  },
  // 站点2 已停用：该站现要求微信安全授权，脚本裸提交恒返回 403 pdd_web_auth_required。
  // 如需恢复，取消下方注释并在 SITES 中加入该对象：
  // {
  //   name: "站点2",
  //   kind: "publisher",
  //   homeUrl: "https://pqpdd.t6k.cn/pdd.html",
  //   submitUrl: "https://pqpdd.t6k.cn/api/codes",
  //   extraHeaders: {
  //     "Origin": "https://pqpdd.t6k.cn",
  //     "Referer": "https://pqpdd.t6k.cn/pdd.html",
  //     "Accept": "application/json, text/plain, */*",
  //   },
  // },
  // 站点3 已停用：目前该站已不可用（接口失效/已关闭）。如需恢复，取消下方注释即可。
  // {
  //   name: "站点3",
  //   kind: "token",
  //   tokenUrl: "https://pdd.dcvx.cn/api.php?action=get_token",
  //   submitUrl: "https://pdd.dcvx.cn/api.php?action=add",
  //   tokenTimeoutMs: 5000,
  //   submitTimeoutMs: 8000,
  //   maxAttempts: 2,
  //   extraHeaders: {
  //     "Origin": "https://pdd.dcvx.cn",
  //     "Referer": "https://pdd.dcvx.cn/",
  //     "Accept": "application/json, text/plain, */*",
  //   },
  // },
  // 站点4 已停用：2026-12-30 起提交前要求微信小程序安全校验，裸提交不再适用。
  // 如需恢复，取消下方注释并在 SITES 中加入该对象：
  // {
  //   name: "站点4",
  //   kind: "form",
  //   homeUrl: "https://huzhu.space/pdd",
  //   submitUrl: "https://huzhu.space/api/submit_code",
  //   formIncludeMachine: false,
  //   submitTimeoutMs: 8000,
  //   maxAttempts: 2,
  //   extraHeaders: {
  //     "Origin": "https://huzhu.space",
  //     "Referer": "https://huzhu.space/pdd",
  //     "Accept": "*/*",
  //   },
  // },
  {
    name: "站点5",
    kind: "token",
    tokenUrl: "http://bz.5138zhuan.com/api.php?action=get_token",
    submitUrl: "http://bz.5138zhuan.com/api.php?action=add",
    tokenTimeoutMs: 5000,
    submitTimeoutMs: 8000,
    maxAttempts: 2,
    extraHeaders: {
      "Origin": "http://bz.5138zhuan.com",
      "Referer": "http://bz.5138zhuan.com/index-new.html",
      "Accept": "*/*",
    },
  },
  {
    name: "站点6",
    kind: "form",
    submitUrl: "https://fudai.y1g.cc/api.php",
    formExtraFields: { action: "submit" },
    formIncludeMachine: false,
    formIncludeFingerprint: false,
    formSuccessMode: "ok",
    submitTimeoutMs: 8000,
    maxAttempts: 2,
    extraHeaders: {
      "Origin": "https://fudai.y1g.cc",
      "Referer": "https://fudai.y1g.cc/pdd.php",
      "Accept": "application/json, text/plain, */*",
      "X-Api-Token": "pdd_help_8a3f9c2e_token_2026",
    },
  },
]

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function shortText(value, maxLength = 60) {
  const text = String(value ?? "").replace(/\s+/g, " ").trim()
  return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text
}

function randomHex(length) {
  let value = ""
  for (let index = 0; index < length; index++) {
    value += Math.floor(Math.random() * 16).toString(16)
  }
  return value
}

function hashCodeHex(value) {
  let h = 0
  for (let index = 0; index < value.length; index++) {
    h = ((h << 5) - h + value.charCodeAt(index)) | 0
  }
  return ("00000000" + (h >>> 0).toString(16)).slice(-8)
}

function createPublisherToken() {
  return `${randomHex(8)}-${randomHex(4)}-4${randomHex(3)}-${(8 + Math.floor(Math.random() * 4)).toString(16)}${randomHex(3)}-${randomHex(12)}`
}

const PUBLISHER_TOKEN = createPublisherToken()
const FORM_MACHINE_ID = randomHex(32)
const FORM_FINGERPRINT = hashCodeHex(UA_MOBILE)

function getSetCookieList(headers) {
  if (!headers) return []
  if (typeof headers.getSetCookie === "function") {
    try {
      const list = headers.getSetCookie()
      if (Array.isArray(list) && list.length > 0) return list
    } catch {
      // 回退到 headers.get("set-cookie")
    }
  }
  const raw = typeof headers.get === "function" ? headers.get("set-cookie") : null
  if (!raw) return []
  return raw.split(/,(?=\s*[^;,=]+=[^;,]+)/)
}

function parseSetCookie(headers) {
  return getSetCookieList(headers)
    .map((part) => String(part).split(";")[0].trim())
    .filter(Boolean)
    .join("; ")
}

async function httpRequest(url, options = {}) {
  const { timeoutMs = TIMEOUT_MS, ...rest } = options
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const headers = {
      "User-Agent": UA_MOBILE,
      "Accept-Language": ACCEPT_LANG,
      ...(rest.headers ?? {}),
    }
    const response = await fetch(url, {
      redirect: "follow",
      ...rest,
      headers,
      signal: controller.signal,
    })
    const text = await response.text()
    let jsonOrNull = null
    try {
      jsonOrNull = JSON.parse(text)
    } catch {
      // 忽略非 JSON 响应体
    }

    return {
      status: response.status,
      headers: response.headers,
      text,
      jsonOrNull,
    }
  } catch (error) {
    const isAbort = error?.name === "AbortError" || /abort/i.test(String(error?.message ?? ""))
    const message = isAbort ? "请求超时" : (error?.message ?? String(error))
    const cause = !isAbort && error?.cause?.message ? ` (${error.cause.message})` : ""
    const wrapped = new Error(message + cause)
    wrapped.kind = isAbort ? "timeout" : "network"
    throw wrapped
  } finally {
    clearTimeout(timer)
  }
}

function makeResult(siteName, ok, status, message, httpStatus, attempts = 0) {
  return {
    siteName,
    ok,
    status,
    message: shortText(message),
    httpStatus,
    attempts,
  }
}

async function withRetry(fn, options) {
  const maxAttempts = options.maxAttempts ?? MAX_ATTEMPTS
  let lastResult = null

  for (let index = 0; index < maxAttempts; index++) {
    try {
      const result = await fn()
      const attempts = index + 1
      lastResult = { ...result, attempts }

      if (result.ok || result.status === "businessFail" || result.status === "clientError") {
        return lastResult
      }
    } catch (error) {
      const status = error?.kind ?? "exception"
      lastResult = makeResult(options.label, false, status, error?.message ?? String(error), null, index + 1)
    }

    if (index < maxAttempts - 1) {
      const delay = BACKOFF_BASE_MS * Math.pow(2, index) + Math.random() * BACKOFF_JITTER_MS
      console.log(`[${options.label}] 第 ${index + 1} 次失败，${Math.round(delay)}ms 后重试：${lastResult.message}`)
      await sleep(delay)
    }
  }

  const finalMessage = lastResult?.message ?? "未知错误"
  return {
    ...(lastResult ?? makeResult(options.label, false, "exception", finalMessage, null)),
    ok: false,
    status: "retryExhausted",
    message: finalMessage,
    attempts: maxAttempts,
  }
}

function httpStatusResult(siteName, status) {
  if (status >= 500 || status === 408 || status === 429) {
    return makeResult(siteName, false, "serverTransient", `HTTP${status}`, status)
  }
  if (status >= 400) {
    return makeResult(siteName, false, "clientError", `HTTP${status}`, status)
  }
  return null
}

function jsonMessage(json) {
  const detail = json?.detail
  if (typeof detail === "string") return detail
  if (Array.isArray(detail) && detail.length > 0) return String(detail[0]?.msg ?? detail[0]?.message ?? "")
  if (detail && typeof detail === "object") {
    const objMsg = detail.msg ?? detail.message ?? detail.error
    if (objMsg) return String(objMsg)
  }
  return String(json?.message ?? json?.msg ?? json?.error ?? "")
}

function compressBusinessFailMessage(text) {
  const t = String(text ?? "").replace(/\s+/g, " ").trim()
  return t || "提交失败"
}

function containsSuccessKeyword(text) {
  return /成功|已提交|已加入|添加成功|提交成功/.test(text ?? "")
}

function parsePublisherResponse(site, response) {
  const siteName = site.name
  const json = response.jsonOrNull
  if (json) {
    if (json.ok === true) {
      return makeResult(siteName, true, "success", json.message ?? "提交成功", response.status)
    }
    const msg = jsonMessage(json)
    if (containsSuccessKeyword(msg)) {
      return makeResult(siteName, true, "success", msg || "提交成功(message兜底)", response.status)
    }
    return makeResult(siteName, false, "businessFail", compressBusinessFailMessage(msg || "提交失败"), response.status)
  }

  const statusResult = httpStatusResult(siteName, response.status)
  if (statusResult) return statusResult

  if (/成功|已提交|已加入/.test(response.text)) {
    return makeResult(siteName, true, "success", "提交成功(文本兜底)", response.status)
  }
  if (/失败|错误|重复|已结束|已满/.test(response.text)) {
    return makeResult(siteName, false, "businessFail", compressBusinessFailMessage(response.text), response.status)
  }
  return makeResult(siteName, false, "parse", `响应格式异常: ${shortText(response.text, 40)}`, response.status)
}

function parseTokenResponse(site, response) {
  const siteName = site.name
  const json = response.jsonOrNull

  if (json) {
    if (json.success === true || json.code === 0 || json.status === "success") {
      return makeResult(siteName, true, "success", json.msg ?? json.message ?? "提交成功", response.status)
    }

    const msg = String(json.msg ?? json.message ?? "")
    if (containsSuccessKeyword(msg)) {
      return makeResult(siteName, true, "success", msg || "提交成功(message兜底)", response.status)
    }

    if (msg) {
      return makeResult(siteName, false, "businessFail", compressBusinessFailMessage(msg), response.status)
    }
  }

  const statusResult = httpStatusResult(siteName, response.status)
  if (statusResult) return statusResult

  if (!json) return makeResult(siteName, false, "parse", "响应不是 JSON", response.status)

  return makeResult(siteName, false, "businessFail", compressBusinessFailMessage("提交失败"), response.status)
}

function parseFormResponse(site, response) {
  const siteName = site.name
  const json = response.jsonOrNull

  if (json) {
    const msg = String(json.msg ?? json.message ?? "")
    const success = site.formSuccessMode === "ok" ? json.ok === true : json.code === 0
    if (success) {
      return makeResult(siteName, true, "success", msg || "提交成功", response.status)
    }
    return makeResult(siteName, false, "businessFail", compressBusinessFailMessage(msg || "提交失败"), response.status)
  }

  const statusResult = httpStatusResult(siteName, response.status)
  if (statusResult) return statusResult

  return makeResult(siteName, false, "parse", `响应不是 JSON: ${shortText(response.text, 40)}`, response.status)
}

async function submitPublisherCode(site, code) {
  return withRetry(async () => {
    const homeResponse = await httpRequest(site.homeUrl, {
      method: "GET",
      headers: { "Accept": "text/html,*/*" },
    })
    const homeStatusResult = httpStatusResult(site.name, homeResponse.status)
    if (homeStatusResult) return homeStatusResult

    const cookie = parseSetCookie(homeResponse.headers)
    const headers = {
      ...site.extraHeaders,
      "Content-Type": "application/json",
      "X-Publisher-Token": PUBLISHER_TOKEN,
    }
    if (cookie) headers.Cookie = cookie

    const submitResponse = await httpRequest(site.submitUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({ platform: "pdd", code, publisher_token: PUBLISHER_TOKEN }),
    })

    return parsePublisherResponse(site, submitResponse)
  }, { label: site.name })
}

async function submitTokenSite(site, code) {
  return withRetry(async () => {
    const tokenResponse = await httpRequest(site.tokenUrl, {
      method: "GET",
      headers: { "Accept": "application/json, text/plain, */*" },
      timeoutMs: site.tokenTimeoutMs,
    })
    const tokenStatusResult = httpStatusResult(site.name, tokenResponse.status)
    if (tokenStatusResult) return tokenStatusResult

    const token = tokenResponse.jsonOrNull?.token
    if (typeof token !== "string" || token.trim() === "") {
      return makeResult(site.name, false, "preflight", "未获取到提交 Token", tokenResponse.status)
    }

    const cookie = parseSetCookie(tokenResponse.headers)
    const headers = {
      ...site.extraHeaders,
      "Content-Type": "application/json",
    }
    if (cookie) headers.Cookie = cookie

    const submitResponse = await httpRequest(site.submitUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({ number: code, token, honeypot: "" }),
      timeoutMs: site.submitTimeoutMs,
    })

    return parseTokenResponse(site, submitResponse)
  }, { label: site.name, maxAttempts: site.maxAttempts })
}

async function submitFormSite(site, code, ctx) {
  return withRetry(async () => {
    const headers = {
      ...site.extraHeaders,
      "Content-Type": "application/x-www-form-urlencoded",
    }

    if (site.homeUrl) {
      let cookie = ctx.formSessionCookies.get(site.homeUrl)
      if (!cookie) {
        const homeResponse = await httpRequest(site.homeUrl, {
          method: "GET",
          headers: { "Accept": "text/html,*/*" },
        })
        const homeStatusResult = httpStatusResult(site.name, homeResponse.status)
        if (homeStatusResult) return homeStatusResult

        cookie = parseSetCookie(homeResponse.headers)
        if (!cookie) {
          return makeResult(site.name, false, "preflight", "未获取到站点会话 Cookie", homeResponse.status)
        }
        ctx.formSessionCookies.set(site.homeUrl, cookie)
      }
      headers.Cookie = cookie
    }

    const form = new URLSearchParams()
    for (const [key, value] of Object.entries(site.formExtraFields ?? {})) {
      form.set(key, value)
    }
    form.set("code", code)
    if (site.formIncludeMachine !== false) {
      form.set("machine", FORM_MACHINE_ID)
    }
    if (site.formIncludeFingerprint !== false) {
      form.set("fingerprint", FORM_FINGERPRINT)
    }

    const submitResponse = await httpRequest(site.submitUrl, {
      method: "POST",
      headers,
      body: form.toString(),
      timeoutMs: site.submitTimeoutMs,
    })

    return parseFormResponse(site, submitResponse)
  }, { label: site.name, maxAttempts: site.maxAttempts })
}

async function submitBySite(site, code, ctx) {
  if (site.kind === "publisher") return submitPublisherCode(site, code)
  if (site.kind === "token") return submitTokenSite(site, code)
  if (site.kind === "form") return submitFormSite(site, code, ctx)
  return makeResult(site.name ?? "未知站点", false, "preflight", "未知站点类型", null)
}

async function submitOneCode(code) {
  const ctx = { formSessionCookies: new Map() }
  const settledResults = await Promise.allSettled(SITES.map((site) => submitBySite(site, code, ctx)))

  const sites = settledResults.map((result, index) => {
    if (result.status === "fulfilled") return result.value
    const reason = result.reason instanceof Error ? result.reason.message : String(result.reason)
    const site = SITES[index]
    return makeResult(site.name, false, "exception", reason, null, site.maxAttempts ?? MAX_ATTEMPTS)
  })

  return { code, sites }
}

export {
  CODE_LENGTH,
  CODE_LENGTH_MIN,
  CODE_LENGTH_MAX,
  MAX_ATTEMPTS,
  SITES,
  makeResult,
  submitOneCode,
}
