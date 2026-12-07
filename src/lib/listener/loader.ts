import fs from "node:fs/promises"
import path from "node:path"
import { pathToFileURL } from "node:url"
import type EventListener from "./listener.ts"
import type { Adapter, FrameworkEvent } from "../types/events.ts"

/**
 * 加载监听事件
 */
class ListenerLoader {
  /**
   * 监听事件加载
   */
  async load() {
    Bot.makeLog("info", "-----------", "Listener")
    Bot.makeLog("info", "加载监听事件中...", "Listener")
    const eventPromise = (await fs.readdir("./lib/events"))
      .filter(file => file.endsWith(".js"))
      .map(this.loadEvent)
    await Promise.allSettled(eventPromise)
    Bot.makeLog("info", `加载监听事件[${eventPromise.length}个]`, "Listener")

    Bot.makeLog("info", "-----------", "Adapter")
    Bot.makeLog("info", "加载适配器中...", "Adapter")
    const adapterPromise = Bot.adapter.map(this.loadAdapter)
    await Promise.allSettled(adapterPromise)
    Bot.makeLog("info", `加载适配器[${adapterPromise.length}个]`, "Adapter")
  }

  async loadEvent(file: string) {
    Bot.makeLog("debug", [`加载监听事件 ${file}`], "Listener")
    try {
      const entry = pathToFileURL(path.resolve("lib/events", file))
      const module: { default?: new () => EventListener } = await import(entry.href)
      if (!module.default) return
      const listener = new module.default()
      const on = listener.once ? "once" : "on"

      for (const type of Array.isArray(listener.event) ? listener.event : [listener.event]) {
        const e = Reflect.get(listener, type) ? type : "execute"
        const execute = Reflect.get(listener, e) as (event: FrameworkEvent) => unknown
        Bot[on](listener.prefix + type, execute.bind(listener))
      }
    } catch (err) {
      Bot.makeLog("error", [`监听事件加载错误 ${file}`, err], "Listener")
    }
  }

  async loadAdapter(adapter: Adapter) {
    Bot.makeLog("debug", [`加载适配器 ${adapter.name}(${adapter.id})`], "Adapter")
    try {
      await adapter.load()
    } catch (err) {
      Bot.makeLog("error", [`适配器加载错误 ${adapter.name}(${adapter.id})`, err], "Adapter")
    }
  }
}

export default new ListenerLoader()
