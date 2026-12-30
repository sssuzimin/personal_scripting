import { Script, Navigation, NavigationStack, List, TextField, Button, Text, useState } from "scripting"
import { runEngine, notifyResult, CODE_LENGTH } from "./pdd"

function MainView() {
  const dismiss = Navigation.useDismiss()
  const [text, setText] = useState("")
  const [phase, setPhase] = useState<"input" | "loading" | "result">("input")
  const [exitText, setExitText] = useState("")
  const [errorText, setErrorText] = useState("")

  async function handleSubmit() {
    setPhase("loading")
    try {
      const report = await runEngine(text)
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
        navigationTitle="PDD组队（本地）"
        navigationBarTitleDisplayMode="inline"
        toolbar={{ cancellationAction: <Button title="关闭" action={dismiss} /> }}
      >
        {phase === "input" ? (
          <>
            <Text>输入拼多多组队码，支持多组连写（每 {CODE_LENGTH} 位一组）。</Text>
            <TextField
              title="组队码"
              value={text}
              onChanged={(value: string) => setText(value)}
              prompt="例如 12345678 或连续多组"
              autofocus
            />
            <Button title="提交" action={handleSubmit} />
          </>
        ) : phase === "loading" ? (
          <Text>提交中…</Text>
        ) : (
          <>
            {errorText ? (
              <Text>脚本异常: {errorText}</Text>
            ) : (
              <Text>{exitText}</Text>
            )}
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
