import assert from "node:assert/strict"
import fs from "node:fs/promises"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { createRequire } from "node:module"
import { upstreamModules } from "../support/upstream.ts"

const load = name => import(pathToFileURL(path.resolve(name)).href)
const plain = value => JSON.parse(JSON.stringify(value))

async function probe() {
  assert.equal(globalThis.Bot, undefined)
  assert.equal(globalThis.redis, undefined)
  const { default: Yunzai } = await load("lib/bot.js")
  globalThis.Bot = new Yunzai()
  assert.equal(globalThis.redis, undefined)
  const { default: Plugin, PluginCleanup } = await load("lib/plugins/plugin.js")
  const { default: loader } = await load("lib/plugins/loader.js")
  const { default: Handler } = await load("lib/plugins/handler.js")
  const { default: Runtime } = await load("lib/plugins/runtime.js")
  const { default: cfg } = await load("lib/config/config.js")
  const { default: util } = await load("lib/util.js")
  assert.equal(util.constructor.name, "")
  const { default: common } = await load("lib/common/common.js")
  assert.equal(common.mkdirs("scratch/folder"), true)
  assert.deepEqual(common.makeForwardMsg(undefined, [0, ""], "description"), { type: "node", data: [{ message: "description" }, { message: 0 }, { message: "" }] })
  const { default: Render } = await load("lib/renderer/Renderer.js")
  assert.equal(globalThis.plugin, Plugin)
  assert.equal(globalThis.Renderer, Render)
  const supplied = await fs.readFile("config/config/bot.yaml", "utf8")
  assert.match(supplied, /update_time: 0/)
  assert.equal(await fs.readFile("config/config/group.yaml", "utf8"), await fs.readFile("config/default_config/group.yaml", "utf8"))

  const original = process.argv[2] === "baseline"
  const names = {}
  for (const file of upstreamModules) {
    if (["app.js", "lib/tools/web.js"].includes(file)) continue
    const js = await load(file)
    if (!original) {
      const ts = await load("src/" + file.replace(/\.js$/, ".ts"))
      assert.deepEqual(Object.keys(js), Object.keys(ts), file)
      for (const key of Object.keys(js)) assert.equal(js[key], ts[key], `${file}: ${key}`)
    }
    names[file] = Object.keys(js)
  }
  const require = createRequire(pathToFileURL(path.resolve("package.json")))
  for (const name of ["lodash", "md5", "moment", "node-fetch", "oicq"]) {
    const linked = await load(require.resolve(name))
    const local = await load(`lib/modules/${name}/index.js`)
    assert.equal(linked, local, name)
  }
  assert.equal((await load("lib/modules/oicq/index.js")).segment, segment)
  assert.equal((await load("lib/modules/moment/index.js")).default.duration(2, "hours").asMinutes(), 120)
  const lodash = (await load("lib/modules/lodash/index.js")).default
  assert.throws(() => lodash.defaults(Object.freeze({}), { value: 1 }), TypeError)
  assert.equal(Bot.adapter.length, 7)
  const adapters = Bot.adapter.map(adapter => [adapter.path, Object.keys(adapter), Object.getOwnPropertyNames(Object.getPrototypeOf(adapter))])
  const adapter = id => Bot.adapter.find(adapter => adapter.name === id)
  const satori = adapter("Satori")
  const milky = adapter("Milky")
  const pieces = ["hi", { type: "at", qq: "all" }, { type: "image", file: "https://example.invalid/img" }]
  const segments = await Promise.all([milky.makeMsg(pieces), satori.makeSatoriElements(pieces), adapter("OneBotv11").makeMsg(pieces)])
  const parsed = [satori.parseElements('a<at id="001"/><img src="s"/>b'), milky.parseMsg([{ type: "mention", data: { user_id: "001" } }])]
  for (const name of ["OneBotv11", "ComWeChat"]) {
    const protocol = adapter(name)
    let request
    const socket = { sendMsg(payload) { request = payload } }
    const pending = protocol.sendApi({ self_id: "fixture" }, socket, "test", { payload: 1 })
    protocol.message(JSON.stringify({ echo: request.echo, retcode: 0, data: { message_id: 42, extra: false } }), socket)
    const reply = await pending
    assert.equal(reply.message_id, 42)
    assert.equal(reply.extra, false)
    assert.equal(protocol.echo.size, 0)
    const rejected = protocol.sendApi({ self_id: "fixture" }, socket, "bad")
    protocol.message(JSON.stringify({ echo: request.echo, retcode: 8, wording: "failed", message: "failed" }), socket)
    await assert.rejects(rejected, error => error.error.retcode === 8)
    assert.equal(protocol.echo.size, 0)
  }
  const opq = adapter("OPQBot")
  const opqMessage = await opq.sendMsg(async data => data, async () => null, ["hello", { type: "at", qq: 42 }])
  assert.deepEqual(opqMessage, { Content: "hello", Images: [], AtUinLists: [{ Uin: 42 }] })
  await assert.rejects(satori.makeSatoriElements({ type: "node", data: ["a"] }), TypeError)
  const login = satori.ensureBot({ user: { id: "001" }, platform: "fixture", status: 1 })
  assert.equal(satori.ensureBot({ user: { id: "001" }, status: 2 }), login)
  assert.equal(login.info, login)
  assert.equal(Bot["001"], login)
  const other = satori.ensureBot({ user: { id: "2" }, platform: "fixture", status: 1 })
  login.fl.set("001", { user_id: "001" })
  other.fl.set(1, { user_id: 1 })
  assert.equal(Bot.pickFriend("001").bot, login)
  assert.equal(Bot.pickFriend("1").bot, other)
  assert.equal(Bot.pickFriend("0001", true), false)
  assert.equal(Bot.uin.includes(2), true)
  login.protocolExtension = function () { return this }
  assert.equal(Bot.protocolExtension(), login)
  assert.throws(() => login.pickFriend("peer").getInfo(), TypeError)
  const emitted = []
  for (const key of ["message.group.normal", "message.group", "message"]) Bot.on(key, event => emitted.push([key, event.user_id]))
  const event = { self_id: "001", user_id: "user", group_id: "001", message_type: "group", post_type: "message", message: [segment.at("001"), { type: "text", text: " / hello " }] }
  Bot.em("message.group.normal", event)
  assert.deepEqual(Object.getOwnPropertyDescriptor(event, "bot"), { value: login, enumerable: false, writable: false, configurable: false })
  const runtime = await Runtime.init(event)
  assert.ok(event.runtime instanceof Runtime)
  const groupCfg = cfg.getGroup("001", "001")
  loader.dealEvent(event, groupCfg)
  const sent = []
  const permission = loader.filtPermission({ ...event, reply: msg => sent.push(msg) }, { reg: ".", fnc: "noop", permission: "master" })
  const cooldown = [loader.checkLimit(event, groupCfg), loader.checkLimit(event, groupCfg)]
  const handlerOrder = []
  Handler.add({ ns: "first", key: "probe", priority: 1, fn(e, args, reject) { handlerOrder.push(1); reject() } })
  Handler.add({ ns: "last", key: "probe", fn() { handlerOrder.push(2); return 0 } })
  assert.equal(await Handler.call("probe", event), 0)
  Handler.del("first"); Handler.del("last")
  assert.equal(Handler.has("probe"), false)
  class Legacy extends plugin {}
  const instance = new Legacy({ name: "fixture" })
  assert.ok(instance instanceof Plugin)
  const keys = Object.keys(instance)
  Plugin.prototype.fixture = () => 7
  assert.equal(instance.fixture(), 7)
  instance.e = event
  const context = instance.setContext("type", false, 0)
  assert.equal(instance.getContext("type"), context)
  instance.finish("type")
  assert.equal(instance.getContext("type"), undefined)
  const pending = instance.awaitContext(false, 0)
  instance.resolveContext(instance.getContext("resolveContext"))
  assert.equal(await pending, event)
  instance.addCleanup(() => {})
  assert.equal(instance[PluginCleanup].length, 1)
  const order = []
  await Promise.all([1, 2].map(number => Render.withTpl("demo", {}, async () => { order.push(number); await Promise.resolve(); order.push(-number) })))
  assert.deepEqual(order, [1, -1, 2, -2])
  const values = await util.getMap("scratch-store")
  assert.ok(values.db)
  await values.set("nested", new Map([["a", 1]])); await values.get("nested").set("b", 2)
  await values.set("remove", 3); assert.equal(await values.delete("remove"), true)
  await values.db.close()
  const reopened = await util.getMap("scratch-store")
  const persisted = [...reopened.get("nested")]
  assert.equal(reopened.has("remove"), false)
  await reopened.db.close()
  await fs.writeFile("template.html", "<b>{{value}}</b>")
  const html = await fs.readFile(Render.dealTpl("test", { tplFile: "template.html", value: "<&" }), "utf8")
  return plain({ names, adapters, segments, parsed, master: cfg.master, masterQQ: cfg.masterQQ, emitted, keys, eventKeys: Object.keys(event), msg: event.msg, permission, sent, cooldown, handlerOrder, persisted, html, order, runtime: typeof runtime })
}

try {
  console.log(`FIXTURE_RESULT=${JSON.stringify(await probe())}`)
  process.exit(0)
} catch (error) { console.error(error); process.exit(1) }
