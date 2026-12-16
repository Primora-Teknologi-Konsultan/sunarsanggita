import assert from 'node:assert/strict'
import { browserPage } from './cdp.mjs'

const p = await browserPage()
const read = expression => p.evaluate(expression)
const wait = expression => p.until('Boolean(' + expression + ')')
const focus = selector => read('void document.querySelector(' + JSON.stringify(selector) + ').focus()')
const fill = (id, value) => read(`(() => {
  const input = document.getElementById(${JSON.stringify(id)})
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)})
  input.dispatchEvent(new Event('input', { bubbles: true }))
})()`)
const key = async (key, code, modifiers = 0) => {
  for (const type of ['keyDown', 'keyUp']) await p.send('Input.dispatchKeyEvent', {
    key, code: key, type, windowsVirtualKeyCode: code, modifiers,
    ...(key === 'Enter' && type === 'keyDown' ? { text: '\r', unmodifiedText: '\r' } : {}),
  })
}
async function accessibleNode(name, role) {
  const { nodes } = await p.send('Accessibility.getFullAXTree')
  const node = nodes.find(node => !node.ignored && node.name?.value === name && role.includes(node.role?.value))
  assert.ok(node, 'Accessibility tree should expose ' + name)
  return node
}
const activeName = () => read('document.activeElement.id || document.activeElement.getAttribute("aria-label") || document.activeElement.value')
async function enterAndWaitForBusy(count) {
  await key('Enter', 13)
  await wait('window.loginFixture.calls === ' + count + ' && document.querySelector("form").getAttribute("aria-busy") === "true"')
  assert.equal(await activeName(), 'Masuk')
  assert.ok(await read(`(() => {
    const button = document.querySelector('.login-submit')
    return !button.disabled && button.getAttribute('aria-disabled') === 'true' &&
      [...document.querySelectorAll('[role=status]')].some(status => !status.closest('form') && status.textContent === 'Sedang memproses autentikasi.')
  })()`))
  const button = await accessibleNode('Masuk', ['button'])
  assert.ok(button.properties.some(state => state.name === 'disabled' && state.value.value === true))
}
const generalAnnouncement = () => read('document.querySelector(".login-feedback [aria-live=assertive]").textContent')

try {
  await p.send('Page.navigate', { url: 'http://localhost:5173/login' })
  await wait('document.activeElement.id === "login-heading"')
  await p.send('Page.bringToFront')
  await p.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
  assert.equal(await read('document.documentElement.lang'), 'id')
  await read(`(async () => {
    const { api } = await import('/src/services/api.js')
    const fixture = window.loginFixture = { calls: 0, status: 401 }
    api.defaults.baseURL = 'https://sunar-fixture.invalid/api'
    api.defaults.adapter = async config => {
      if (config.url !== '/auth/login' || config.method !== 'post') throw Error('Unexpected fixture endpoint')
      fixture.calls++
      await new Promise(resolve => { fixture.release = resolve })
      throw { config, response: { status: fixture.status } }
    }
  })()`)

  for (const [name, roles] of [
    ['Masuk ke Akun', ['heading']], ['Masuk sebagai', ['group']], ['Admin', ['radio']], ['Pengajar', ['radio']],
    ['Username', ['textbox', 'textField']], ['Password', ['textbox', 'textField']], ['Tampilkan password', ['button']],
    ['Ingat saya', ['checkbox', 'checkBox']], ['Masuk', ['button']],
  ]) await accessibleNode(name, roles)
  for (const expected of ['admin', 'username', 'password', 'Tampilkan password', 'on', 'Masuk']) {
    await key('Tab', 9)
    assert.equal(await activeName(), expected)
  }
  await key('Tab', 9, 8)
  await key('Tab', 9, 8)
  await key('Enter', 13)
  await wait('document.activeElement.getAttribute("aria-label") === "Sembunyikan password" && document.querySelector("#password").type === "text"')
  await key('Enter', 13)
  await wait('document.querySelector("#password").type === "password"')
  await fill('username', 'fixture')
  await fill('password', 'fixture-value')
  await focus('.login-submit')
  await enterAndWaitForBusy(1)
  await key('Enter', 13)
  assert.equal(await read('window.loginFixture.calls'), 1)
  await read('window.loginFixture.release()')
  await wait('document.activeElement.id === "password" && document.querySelector("#password-error")')
  const password = await accessibleNode('Password', ['textbox', 'textField'])
  assert.equal(password.description.value, 'Username atau password tidak sesuai.')
  assert.equal(await generalAnnouncement(), '')

  await focus('input[value=admin]')
  await key('ArrowRight', 39)
  await wait('document.activeElement.value === "pengajar" && document.querySelector("#teacherCode")')
  const selected = await accessibleNode('Pengajar', ['radio'])
  assert.equal(selected.properties.find(state => state.name === 'checked').value.value, 'true')
  assert.equal((await accessibleNode('Kode Pengajar', ['textbox', 'textField'])).description.value, 'Gunakan kode dan PIN Pengajar yang diberikan oleh admin.')
  assert.equal((await accessibleNode('PIN Pengajar', ['textbox', 'textField'])).description.value, 'PIN terdiri dari enam digit angka.')
  for (const expected of ['teacherCode', 'pin', 'Tampilkan PIN', 'Masuk']) {
    await key('Tab', 9)
    assert.equal(await activeName(), expected)
  }
  await key('Tab', 9, 8)
  await key('Enter', 13)
  await wait('document.activeElement.getAttribute("aria-label") === "Sembunyikan PIN" && document.querySelector("#pin").type === "text"')
  await key('Enter', 13)
  await wait('document.querySelector("#pin").type === "password"')
  assert.deepEqual(await read(`['teacherCode','pin'].map(id => [...document.getElementById(id).labels].map(label => label.htmlFor))`), [['teacherCode'], ['pin']])

  await fill('teacherCode', 'PGJ-FIXTURE')
  await fill('pin', '00001')
  await focus('.login-submit')
  await key('Enter', 13)
  await wait('document.activeElement.id === "pin" && document.querySelector("#pin-error")')
  assert.equal(await read('window.loginFixture.calls'), 1)
  assert.equal((await accessibleNode('PIN Pengajar', ['textbox', 'textField'])).description.value, 'PIN Pengajar harus terdiri dari enam digit angka.')
  assert.equal(await generalAnnouncement(), '')
  await fill('pin', '000001')
  await enterAndWaitForBusy(2)
  await read('window.loginFixture.release()')
  await wait('document.activeElement.id === "pin" && document.querySelector("#pin-error")?.textContent.includes("tidak sesuai")')
  assert.equal((await accessibleNode('PIN Pengajar', ['textbox', 'textField'])).description.value, 'Kode Pengajar atau PIN tidak sesuai.')
  assert.equal(await generalAnnouncement(), '')

  await read('void (window.loginFixture.status = 503)')
  await focus('.login-submit')
  await enterAndWaitForBusy(3)
  await read('window.loginFixture.release()')
  await wait('document.querySelector(".login-feedback [aria-live=assertive]").textContent.includes("gangguan")')
  assert.equal(await activeName(), 'Masuk')
  assert.equal(await read('document.querySelector("#pin-error") === null'), true)
  await key('Tab', 9, 8)
  assert.equal(await activeName(), 'Tampilkan PIN')

  for (const width of [320, 390, 768, 1440]) {
    await p.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 })
    await read('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
    assert.ok(await read('document.documentElement.scrollWidth <= innerWidth + 1'))
    assert.ok(await read('[...document.querySelectorAll(".login-role-options input")].every(input => input.getBoundingClientRect().height >= 44 && input.getBoundingClientRect().width >= 44)'))
    await focus('input[value=pengajar]')
    await key('Tab', 9)
    assert.ok(await read('document.activeElement.id === "teacherCode" && getComputedStyle(document.activeElement).outlineWidth === "3px"'))
  }
  await p.send('Emulation.setDeviceMetricsOverride', { width: 720, height: 450, deviceScaleFactor: 1, mobile: false })
  await p.send('Emulation.setPageScaleFactor', { pageScaleFactor: 2 })
  assert.ok(await read('document.documentElement.scrollWidth <= innerWidth + 1'))
  console.log('PASS Login Admin/Pengajar AX names, native radio keys, password toggles, loading focus and submit guard, field-only errors, general 503, visible focus, 320–1440px and 200% zoom')
} finally {
  await p.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 }).catch(() => {})
  p.close()
}
