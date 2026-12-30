// Cloudflare Workers 版：网页输入组队码 -> Worker 代提交到各站点
// 站点配置与提交引擎由 Scripting 本机脚本目录中的 pdd-core.js 提供。

import {
  CODE_LENGTH,
  CODE_LENGTH_MIN,
  CODE_LENGTH_MAX,
  SITES,
  submitOneCode,
} from "../PDD组队（本地）/pdd-core.js"

// 调试用：非空时 API 在未传 code 的情况下使用此值；正式使用前清空
const DEBUG_TEAM_CODE = ""
// 访问口令（可选）：优先读取 Cloudflare Secret / 环境变量 ACCESS_TOKEN，其次使用下面的常量。
// 非空时页面和 API 都需要在网址后加 ?token=你的口令（或带 x-access-token 请求头）。
const ACCESS_TOKEN = ""

// ========== HTTP 接口 ==========

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  })
}

function parseCodeLength(value) {
  const text = String(value ?? "").trim()
  if (!/^\d+$/.test(text)) return null
  const parsed = Number(text)
  if (!Number.isInteger(parsed) || parsed < CODE_LENGTH_MIN || parsed > CODE_LENGTH_MAX) return null
  return parsed
}

function htmlResponse() {
  const html = HTML_PAGE
    .replace(/__CODE_LENGTH_MIN__/g, String(CODE_LENGTH_MIN))
    .replace(/__CODE_LENGTH_MAX__/g, String(CODE_LENGTH_MAX))
    .replace(/__CODE_LENGTH__/g, String(CODE_LENGTH))
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  })
}

export default {
  async fetch(request, env = {}, ctx) {
    const url = new URL(request.url)
    const accessToken = String(env?.ACCESS_TOKEN ?? "") || ACCESS_TOKEN

    if (accessToken) {
      const provided = url.searchParams.get("token") || request.headers.get("x-access-token") || ""
      if (provided !== accessToken) {
        return new Response("无访问权限：请在网址后加 ?token=你的口令", {
          status: 403,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        })
      }
    }

    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
      return htmlResponse()
    }

    if (request.method === "GET" && url.pathname === "/api/health") {
      return jsonResponse({
        ok: true,
        codeLength: CODE_LENGTH,
        codeLengthMin: CODE_LENGTH_MIN,
        codeLengthMax: CODE_LENGTH_MAX,
        sites: SITES.map((site) => site.name),
      })
    }

    if (request.method === "POST" && url.pathname === "/api/submit") {
      let payload = null
      try {
        payload = await request.json()
      } catch {
        return jsonResponse({ ok: false, error: "请求格式错误" }, 400)
      }

      let code = String(payload?.code ?? "").trim()
      if (!code && DEBUG_TEAM_CODE) code = DEBUG_TEAM_CODE

      let codeLength = CODE_LENGTH
      if (payload?.codeLength !== undefined && payload?.codeLength !== null && payload?.codeLength !== "") {
        codeLength = parseCodeLength(payload.codeLength)
        if (codeLength === null) {
          return jsonResponse({ ok: false, error: `组队码位数需为 ${CODE_LENGTH_MIN}-${CODE_LENGTH_MAX} 的整数` }, 400)
        }
      }
      if (!/^\d+$/.test(code) || code.length !== codeLength) {
        return jsonResponse({ ok: false, error: `请输入 ${codeLength} 位组队码` }, 400)
      }

      const result = await submitOneCode(code)
      return jsonResponse({ ok: true, ...result })
    }

    return jsonResponse({ ok: false, error: "Not Found" }, 404)
  },
}

// ========== 前端页面（内联，无外部依赖） ==========

const HTML_PAGE = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#f5f7fb">
<meta name="format-detection" content="telephone=no">
<title>拼多多组队码提交</title>
<style>
:root { color-scheme: light; --bg:#f5f7fb; --card:#ffffff; --text:#1f2937; --muted:#6b7280; --line:#e5e7eb; --primary:#e02e24; --primary-dark:#c4251c; --ok-bg:#e8f7ee; --ok-text:#0a7a3d; --ok-line:#b7e4c7; --fail-bg:#fdecec; --fail-text:#b42318; --fail-line:#f5c2c0; }
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin:0; background:var(--bg); color:var(--text); font-family: system-ui, -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif; }
.wrap { max-width: 760px; margin: 0 auto; padding: 28px max(16px, env(safe-area-inset-right)) 48px max(16px, env(safe-area-inset-left)); }
header h1 { margin:0 0 8px; font-size: 24px; }
.sub { margin:0 0 20px; color:var(--muted); font-size: 14px; line-height: 1.6; }
.card { background:var(--card); border:1px solid var(--line); border-radius:14px; padding:16px; margin-bottom:16px; box-shadow:0 1px 2px rgba(16,24,40,.04); }
.options { display:flex; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px; }
.opt-label { color:var(--muted); font-size:14px; }
.len-input { width:84px; height:40px; border:1px solid var(--line); border-radius:10px; padding:0 8px; font-size:16px; text-align:center; font-family:inherit; color:var(--text); background:#fff; outline:none; }
.len-input:focus { border-color: var(--primary); box-shadow: 0 0 0 3px rgba(224,46,36,.12); }
.len-input:disabled { opacity:.55; }
textarea { display:block; width:100%; min-height:130px; resize:vertical; border:1px solid var(--line); border-radius:10px; padding:12px; font-size:16px; line-height:1.5; font-family: inherit; outline:none; }
textarea:focus { border-color: var(--primary); box-shadow: 0 0 0 3px rgba(224,46,36,.12); }
.actions { display:flex; gap:10px; margin-top:12px; }
button { border:0; border-radius:10px; padding:10px 18px; font-size:15px; cursor:pointer; font-family: inherit; touch-action: manipulation; }
button:disabled { opacity:.55; cursor:not-allowed; }
.primary { background:var(--primary); color:#fff; font-weight:600; }
.primary:hover:not(:disabled) { background:var(--primary-dark); }
.ghost { background:#fff; color:var(--text); border:1px solid var(--line); }
.progress { margin-top:12px; min-height:20px; color:var(--muted); font-size:14px; overflow-wrap:anywhere; }
.hidden { display:none; }
.summary-title { font-size:18px; font-weight:700; }
.summary-sub { margin-top:6px; color:var(--muted); font-size:13px; }
.results { display:flex; flex-direction:column; gap:10px; }
.result-card { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:12px 14px; }
.result-card.error { border-color: var(--fail-line); }
.code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:16px; font-weight:700; letter-spacing:.5px; margin-bottom:8px; word-break:break-all; }
.chips { display:flex; flex-wrap:wrap; gap:8px; }
.chip { display:inline-flex; align-items:center; max-width:100%; padding:4px 10px; border-radius:999px; border:1px solid var(--line); font-size:13px; line-height:1.4; overflow-wrap:anywhere; }
.chip.ok { background:var(--ok-bg); color:var(--ok-text); border-color:var(--ok-line); }
.chip.fail { background:var(--fail-bg); color:var(--fail-text); border-color:var(--fail-line); }
.err-text { color:var(--fail-text); font-size:14px; overflow-wrap:anywhere; }
.foot { margin-top:20px; color:#9ca3af; font-size:12px; text-align:center; }
@media (max-width: 600px) {
  .wrap { padding: 18px max(12px, env(safe-area-inset-right)) calc(28px + env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left)); }
  header h1 { font-size: 21px; }
  .sub { margin-bottom: 14px; }
  .card { padding: 14px; border-radius: 12px; margin-bottom: 12px; }
  .options { gap: 6px; margin-bottom: 10px; }
  .len-input { width: 88px; height: 44px; }
  textarea { min-height: 120px; padding: 10px 12px; }
  .actions button { flex: 1; min-height: 46px; font-size: 16px; }
  .result-card { padding: 10px 12px; }
  .summary-title { font-size: 17px; }
  .foot { margin-top: 16px; }
}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <h1>拼多多组队码提交</h1>
    <p class="sub">输入组队码，自动提交到可用站点。可一次粘贴多个，自动忽略非数字，不足一组的部分会被忽略。</p>
  </header>
  <section class="card">
    <div class="options">
      <label class="opt-label" for="lenInput">组队码位数</label>
      <input id="lenInput" class="len-input" type="number" inputmode="numeric" min="__CODE_LENGTH_MIN__" max="__CODE_LENGTH_MAX__" step="1" value="__CODE_LENGTH__" aria-label="组队码位数">
      <span class="opt-label">位</span>
    </div>
    <textarea id="input" placeholder="在此粘贴组队码，可一次粘贴多个"></textarea>
    <div class="actions">
      <button id="run" class="primary" type="button">开始提交</button>
      <button id="clear" class="ghost" type="button">清空</button>
    </div>
    <div id="progress" class="progress"></div>
  </section>
  <section id="summaryCard" class="card hidden">
    <div id="summaryTitle" class="summary-title"></div>
    <div id="summarySub" class="summary-sub"></div>
  </section>
  <section id="results" class="results"></section>
  <footer class="foot">每个组队码会依次提交，页面保持打开即可。</footer>
</div>
<script>
(function () {
  var CODE_LENGTH_MIN = __CODE_LENGTH_MIN__;
  var CODE_LENGTH_MAX = __CODE_LENGTH_MAX__;
  var codeLength = __CODE_LENGTH__;
  var lenInputEl = document.getElementById('lenInput');
  var inputEl = document.getElementById('input');
  var runBtn = document.getElementById('run');
  var clearBtn = document.getElementById('clear');
  var progressEl = document.getElementById('progress');
  var resultsEl = document.getElementById('results');
  var summaryCard = document.getElementById('summaryCard');
  var summaryTitle = document.getElementById('summaryTitle');
  var summarySub = document.getElementById('summarySub');
  var accessToken = new URLSearchParams(location.search).get('token') || '';

  function readCodeLength() {
    var raw = String(lenInputEl.value == null ? '' : lenInputEl.value).trim();
    if (!/^\\d+$/.test(raw)) return null;
    var n = Number(raw);
    if (!isFinite(n) || Math.floor(n) !== n || n < CODE_LENGTH_MIN || n > CODE_LENGTH_MAX) return null;
    return n;
  }

  function updatePlaceholder() {
    var n = readCodeLength();
    if (n === null) return;
    codeLength = n;
    inputEl.placeholder = '在此粘贴 ' + n + ' 位组队码，可一次粘贴多个';
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function parseCodes(text, len) {
    var digits = String(text == null ? '' : text).replace(/\\D/g, '');
    var codes = [];
    for (var i = 0; i + len <= digits.length; i += len) {
      codes.push(digits.slice(i, i + len));
    }
    return { codes: codes, ignoredTailLength: digits.length % len };
  }

  function siteChip(site) {
    var ok = !!site.ok;
    var text = ok ? '成功' : (site.message || site.status || '失败');
    var cls = ok ? 'ok' : 'fail';
    return '<span class="chip ' + cls + '" title="' + escapeHtml(site.status || '') + '">' + escapeHtml(site.siteName || '站点') + '：' + escapeHtml(text) + '</span>';
  }

  function renderGroup(group) {
    var chips = (group.sites || []).map(siteChip).join('');
    return '<div class="result-card"><div class="code">' + escapeHtml(group.code) + '</div><div class="chips">' + chips + '</div></div>';
  }

  function renderError(code, message) {
    return '<div class="result-card error"><div class="code">' + escapeHtml(code) + '</div><div class="err-text">' + escapeHtml(message) + '</div></div>';
  }

  function setBusy(busy) {
    runBtn.disabled = busy;
    clearBtn.disabled = busy;
    lenInputEl.disabled = busy;
  }

  lenInputEl.addEventListener('input', updatePlaceholder);
  lenInputEl.addEventListener('change', function () {
    var n = readCodeLength();
    if (n !== null) lenInputEl.value = String(n);
    updatePlaceholder();
  });

  runBtn.addEventListener('click', async function () {
    if (runBtn.disabled) return;
    var len = readCodeLength();
    if (len === null) {
      progressEl.textContent = '组队码位数需为 ' + CODE_LENGTH_MIN + '-' + CODE_LENGTH_MAX + ' 的整数';
      lenInputEl.focus();
      return;
    }
    codeLength = len;
    lenInputEl.value = String(len);
    inputEl.placeholder = '在此粘贴 ' + codeLength + ' 位组队码，可一次粘贴多个';

    var parsed = parseCodes(inputEl.value, codeLength);
    var codes = parsed.codes;
    if (!codes.length) {
      progressEl.textContent = '未识别到 ' + codeLength + ' 位组队码' + (parsed.ignoredTailLength > 0 ? '（输入有 ' + parsed.ignoredTailLength + ' 位非整组数字）' : '');
      return;
    }

    setBusy(true);
    resultsEl.innerHTML = '';
    summaryCard.classList.add('hidden');
    var groups = [];

    try {
      for (var i = 0; i < codes.length; i++) {
        var code = codes[i];
        progressEl.textContent = '正在提交 ' + code + ' ... (' + (i + 1) + '/' + codes.length + ')';
        try {
          var apiUrl = '/api/submit' + (accessToken ? '?token=' + encodeURIComponent(accessToken) : '');
          var response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: code, codeLength: codeLength })
          });
          var data = await response.json().catch(function () { return null; });
          if (!response.ok || !data || !data.ok) {
            throw new Error((data && data.error) || ('HTTP ' + response.status));
          }
          var group = { code: data.code || code, sites: data.sites || [] };
          groups.push(group);
          resultsEl.insertAdjacentHTML('beforeend', renderGroup(group));
        } catch (err) {
          var message = (err && err.message) ? err.message : String(err);
          groups.push({ code: code, sites: [] });
          resultsEl.insertAdjacentHTML('beforeend', renderError(code, message));
        }
      }

      var successGroups = 0;
      for (var j = 0; j < groups.length; j++) {
        var anyOk = false;
        for (var k = 0; k < groups[j].sites.length; k++) {
          if (groups[j].sites[k].ok) { anyOk = true; break; }
        }
        if (anyOk) successGroups++;
      }
      var failGroups = groups.length - successGroups;
      summaryCard.classList.remove('hidden');
      summaryTitle.textContent = failGroups === 0
        ? '共 ' + groups.length + ' 组 · 全部成功'
        : '共 ' + groups.length + ' 组 · ' + successGroups + ' 成功 ' + failGroups + ' 失败';
      summarySub.textContent = parsed.ignoredTailLength > 0 ? '已忽略尾部 ' + parsed.ignoredTailLength + ' 位非整组数字' : '';
      progressEl.textContent = '提交完成';
    } finally {
      setBusy(false);
    }
  });

  clearBtn.addEventListener('click', function () {
    if (runBtn.disabled) return;
    inputEl.value = '';
    resultsEl.innerHTML = '';
    summaryCard.classList.add('hidden');
    progressEl.textContent = '';
    inputEl.focus();
  });

  updatePlaceholder();

  inputEl.addEventListener('keydown', function (event) {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      runBtn.click();
    }
  });
})();
</script>
</body>
</html>`
