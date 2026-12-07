import fs from "node:fs/promises"
import assert from "node:assert/strict"
import Plugin, { Bot, cfg, common, Handler, logger, plugin, PluginCleanup, PluginsLoader, puppeteer, redis, Renderer, renderer, Runtime, segment, util } from "trss-yunzai"
import LegacyPlugin, { PluginCleanup as LegacyCleanup } from "../../lib/plugins/plugin.js"
import legacyLoader from "trss-yunzai/lib/plugins/loader.js"
import legacyRenderer from "../../lib/renderer/loader.js"
import legacyRuntime from "../../lib/plugins/runtime.js"
import legacyPuppeteer from "../../lib/puppeteer/puppeteer.js"
import legacyHandler from "../../lib/plugins/handler.js"
import legacyConfig from "../../lib/config/config.js"
import legacyCommon from "../../lib/common/common.js"
import legacyUtil from "../../lib/util.js"

export default class BootProbe extends Plugin {
  constructor() { super({ name: "boot-probe", rule: [{ reg: "^#fixture-ping$", fnc: "pong" }] }) }
  init() {
    Bot.once("exit", () => fs.writeFile("clean-exit.txt", "drained"))
    Bot.once("online", async () => {
      for (const [current, legacy] of [
        [Bot, globalThis.Bot], [segment, globalThis.segment], [logger, globalThis.logger], [redis, globalThis.redis],
        [Renderer, globalThis.Renderer], [Plugin, globalThis.plugin], [plugin, LegacyPlugin],
        [PluginCleanup, LegacyCleanup], [PluginsLoader, legacyLoader], [renderer, legacyRenderer],
        [puppeteer, legacyPuppeteer], [Handler, legacyHandler], [Runtime, legacyRuntime],
        [cfg, legacyConfig], [common, legacyCommon], [util, legacyUtil],
      ]) assert.strictEqual(current, legacy)
      const file = await Bot.fileToUrl(Buffer.from("fixture-only"), { name: "sample", times: 1 })
      const port = Bot.server.address().port
      await fs.writeFile("ready.json", JSON.stringify({ port, file: file.pathname, paths: Object.keys(Bot.wsf), redis: await redis.ping("fixture"), adapters: Bot.adapter.length }))
    })
  }
  pong() { return this.reply("fixture-pong") }
}
