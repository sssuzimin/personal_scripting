import { Script, Navigation, NavigationStack, List, TextField, SecureField, Button, Text, useState } from "scripting"
import { runEngine, notifyResult, CODE_LENGTH, hasAccessToken, setAccessToken } from "./api"

function MainView() {
  const dismiss = Navigation.useDismiss()
  const [codeText, setCodeText] = useState("")
  const [phase, setPhase] = useState<"input" | "loading" | "result">("input")
  const [exitText, setExitText] = useState("")
  const [errorText, setErrorText] = useState("")
  const [showTokenSetup, setShowTokenSetup] = useState(!hasAccessToken())
  const [tokenInput, setTokenInput] = useState("")
  const [tokenError, setTokenError] = useState("")

  function saveToken() {
    if (!setAccessToken(tokenInput)) {
      setTokenError("请输入有效的访问口令")
      return
    }
    setTokenInput("")
    setTokenError("")
    setShowTokenSetup(false)
  }

  async function handleSubmit() {
    setPhase("loading")
    try {
      const report = await runEngine(codeText)
      if (report.shouldNotify) {
        await notifyResult(report.notifyTitle, report.notifyBody)
      }
      setExitText(report.exitText)
      setErrorText("")
    } catch (error) {
      setErrorText(error instanceof Error ? error.message : String(error))
    }
    setPhase("result")
  }

  return (
    <NavigationStack>
      <List
        navigationTitle="PDD组队（云端）"
        navigationBarTitleDisplayMode="inline"
        toolbar={{ cancellationAction: <Button title="关闭" action={dismiss} /> }}
      >
        {phase === "input" ? (
          <>
            {showTokenSetup ? (
              <>
                <Text>首次使用需要设置 Cloudflare Worker 访问口令。口令只保存在本机钥匙串，不会写入 GitHub。</Text>
                <SecureField
                  title="访问口令"
                  value={tokenInput}
                  onChanged={(value: string) => setTokenInput(value)}
                  textContentType="password"
                  submitLabel="done"
                  onSubmit={saveToken}
                />
                {tokenError ? <Text>{tokenError}</Text> : undefined}
                <Button title="保存口令" action={saveToken} />
                {hasAccessToken() ? <Button title="取消" action={() => setShowTokenSetup(false)} /> : undefined}
              </>
            ) : (
              <>
                <Text>输入拼多多组队码，支持多组连写（每 {CODE_LENGTH} 位一组；改位数请修改 api.ts 里的 CODE_LENGTH）。</Text>
                <TextField
                  title="组队码"
                  value={codeText}
                  onChanged={(value: string) => setCodeText(value)}
                  prompt={`输入 ${CODE_LENGTH} 位组队码，可连续多组`}
                  keyboardType="numberPad"
                  autofocus
                />
                <Button title="提交" action={handleSubmit} />
                <Button title="修改访问口令" action={() => setShowTokenSetup(true)} />
              </>
            )}
          </>
        ) : phase === "loading" ? (
          <Text>提交中，请稍候…</Text>
        ) : (
          <>
            {errorText ? (
              <Text>脚本异常: {errorText}</Text>
            ) : (
              <Text>{exitText}</Text>
            )}
            <Button title="返回修改" action={() => setPhase("input")} />
            <Button title="完成" action={dismiss} />
          </>
        )}
      </List>
    </NavigationStack>
  )
}

async function run() {
  await Navigation.present(<MainView />)
  Script.exit()
}

run()
