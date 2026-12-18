import { once } from 'node:events'

export async function browserPage() {
  // Each fixture gets its own tab so sessionStorage from a prior test cannot restore a mock login.
  const debuggerUrl = 'http://127.0.0.1:' + (process.env.SUNAR_CDP_PORT || '9234')
  const targetResponse = await fetch(debuggerUrl + '/json/new?about:blank', { method: 'PUT' })
  if (!targetResponse.ok) throw new Error('Could not open an isolated fixture tab')
  const target = await targetResponse.json()
  const socket = new WebSocket(target.webSocketDebuggerUrl)
  await once(socket, 'open')
  let sequence = 0
  const pending = new Map()
  const listeners = new Map()
  socket.addEventListener('message', ({ data }) => {
    const event = JSON.parse(data)
    if (event.id) {
      const request = pending.get(event.id)
      pending.delete(event.id)
      if (event.error) request?.reject(new Error(event.error.message))
      else request?.resolve(event.result)
    } else listeners.get(event.method)?.forEach((fn) => fn(event.params))
  })
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence
    pending.set(id, { resolve, reject })
    socket.send(JSON.stringify({ id, method, params }))
  })
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text)
    return result.result.value
  }
  const until = async (expression) => {
    for (let count = 0; count < 100; count++) {
      if (await evaluate(expression)) return
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
    throw new Error('Browser condition timed out: ' + expression)
  }
  const on = (method, fn) => listeners.set(method, [...(listeners.get(method) || []), fn])
  await send('Page.enable')
  await send('Runtime.enable')
  await send('Page.bringToFront')
  return { send, evaluate, until, on, close: () => { socket.close(); void fetch(debuggerUrl + '/json/close/' + target.id).catch(() => {}) } }
}
