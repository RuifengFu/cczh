import type { Register } from 'claude-code'

// 工具调用之间的说明文字在存档里是 thinking 块（signature 带 narration），不触发 MessageDisplay
// 钩子；界面把它画成 isSummary 的 AssistantMessage。这里只改绘制，存档和模型上下文不变。
// 普通正文仍由 MessageDisplay 翻译，不在此处理，避免重复翻译。
const SERVICE = 'http://127.0.0.1:8795/hooks/message-display'
const TIMEOUT_MS = 10_000
const MAX_CACHED = 500

export const register: Register = on => {
  const cache = new Map<string, string>()          // 同一块会因滚动/改宽度重画，不重复请求

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    const { text, isSummary } = e.props
    if (isSummary !== true || !text.trim()) return next(e)

    let zh = cache.get(text)
    if (zh === undefined) {
      try {
        const res = await $.http.fetch(SERVICE, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message_id: `narration-${e.requestId}`, index: 0, final: true, delta: text }),
          timeoutMs: TIMEOUT_MS,
        })
        const out = res.ok ? JSON.parse(res.text)?.hookSpecificOutput?.displayContent : undefined
        if (typeof out === 'string' && out.trim()) zh = out
      } catch {
        // 服务不在线或超时：显示英文原文，下次重画再试
      }
      if (zh === undefined) return next(e)
      if (cache.size >= MAX_CACHED) cache.clear()
      cache.set(text, zh)
    }
    return next({ ...e, props: { ...e.props, text: zh } })
  })
}
