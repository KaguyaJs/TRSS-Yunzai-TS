import Plugin from "../../lib/plugins/plugin.js"

export default class Traditional extends Plugin {
  constructor() {
    super({
      name: "legacy-v1", namespace: "fixture", event: "message", priority: 10,
      rule: [{ reg: "^#fixture$", fnc: "run" }], handler: [{ key: "fixture.query", fn: "query" }],
      task: { name: "fixture-task", cron: "0 0 0 1 1 *", fnc() { globalThis.history.push("tick") } },
    })
  }
  init() {
    globalThis.history.push(`init:${this.name}`)
    this.addCleanup(() => globalThis.history.push(`dispose:${this.name}`), () => globalThis.history.push(`restore:${this.name}`))
  }
  query() { return this.name }
  run() { return this.reply(this.name) }
}
