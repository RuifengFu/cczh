import { expect, test } from 'claude-code/testing'

const SITE = { plugin: 'cczh-narration', surface: 'terminal', component: 'AssistantMessage' } as const
const reply = (displayContent: string) => ({
  value: { status: 200, ok: true, headers: {}, text: JSON.stringify({ hookSpecificOutput: { displayContent } }) },
})

test('a summary block is translated once and redrawn from the cache', async ($, on) => {
  const sent: string[] = []
  const drawn: string[] = []
  on('http.fetch', (_, e) => { sent.push(String(e.init?.body)); return reply('正在检查配置。') })
  on('ui.render', { component: 'AssistantMessage' }, (_, e, next) => { drawn.push(e.props.text); return next(e) })
  for (let i = 0; i < 2; i++) {
    const ui = await $.ui.mount({ ...SITE, props: { text: 'Checking the config.', isFirstOfReply: true, isSummary: true } })
    await ui.unmount()
  }
  expect(sent.length).toEqual(1)
  expect(JSON.parse(sent[0]!).delta).toEqual('Checking the config.')
  expect(drawn).toEqual(['正在检查配置。', '正在检查配置。'])
})

test('normal reply text is left to the MessageDisplay hook', async ($, on) => {
  let calls = 0
  on('http.fetch', () => { calls += 1; return reply('x') })
  const ui = await $.ui.mount({ ...SITE, props: { text: 'Done.', isFirstOfReply: true } })
  await ui.unmount()
  expect(calls).toEqual(0)
})

test('the English text stays when the service is down', async ($, on) => {
  const drawn: string[] = []
  on('http.fetch', () => { throw new Error('ECONNREFUSED') })
  on('ui.render', { component: 'AssistantMessage' }, (_, e, next) => { drawn.push(e.props.text); return next(e) })
  const ui = await $.ui.mount({ ...SITE, props: { text: 'Checking the config.', isFirstOfReply: true, isSummary: true } })
  await ui.unmount()
  expect(drawn).toEqual(['Checking the config.'])
})
