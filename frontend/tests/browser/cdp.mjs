import { once } from 'node:events'

export async function browserPage() {
  const targets = await (await fetch('http://127.0.0.1:9234/json/list')).json()
  const socket = new WebSocket(targets.find((row) => row.type === 'page').webSocketDebuggerUrl)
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
  return { send, evaluate, until, on, close: () => socket.close() }
}
