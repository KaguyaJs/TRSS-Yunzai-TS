import type { FrameworkEvent } from "../types/events.ts"
import type { MaybePromise } from "../types/core.ts"

type HandlerCallback = (e: FrameworkEvent, args: unknown, reject: (message?: string) => void) => MaybePromise<unknown>
interface HandlerConfig {
  ns?: string | undefined
  key?: string | undefined
  event?: string | undefined
  fn?: HandlerCallback | undefined
  self?: object | undefined
  priority?: number | undefined
}
type Entry = Omit<HandlerConfig, "fn" | "key" | "priority"> & { priority: number; fn: HandlerCallback; key: string }
let events: Record<string, Entry[]> = {}
let Handler = {
  add(cfg: HandlerConfig) {
    let { ns, fn, self, priority = 500 } = cfg
    let key = cfg.key || cfg.event
    if (!key || !fn) {
      return
    }
    Handler.del(ns, key)
    logger.mark(`[Handler][Reg]: [${ns}][${key}]`)
    events[key] = events[key] || []
    events[key].push({
      priority,
      fn,
      ns,
      self,
      key,
    })
    events[key] = events[key].sort((a, b) => a.priority - b.priority)
  },
  del(ns: string | undefined, key = "") {
    if (!key) {
      for (let key in events) {
        Handler.del(ns, key)
      }
      return
    }
    if (!events[key]) {
      return
    }
    events[key] = events[key].filter(handler => handler.ns !== ns)
    if (!events[key].length) delete events[key]
  },
  async callAll(key: string, e?: FrameworkEvent, args?: unknown) {
    // 暂时屏蔽调用
    // return Handler.call(key, e, args, true)
  },
  async call(key: string, e: FrameworkEvent, args?: unknown, allHandler = false): Promise<unknown> {
    let ret: unknown
    for (const obj of events[key] ?? []) {
      let fn = obj.fn
      let done = true
      let reject = (msg = "") => {
        if (msg) {
          logger.mark(`[Handler][Reject]: [${obj.ns}][${key}] ${msg}`)
        }
        done = false
      }
      ret = await fn.call(obj.self, e, args, reject)
      if (done && !allHandler) {
        logger.mark(`[Handler][Done]: [${obj.ns}][${key}]`)
        return ret
      }
    }
    return ret
  },
  has(key: string) {
    return !!events[key]
  },
}
export default Handler
