import type { FrameworkEvent, PluginEvent } from "../types/events.ts"
import type { ID, MaybePromise, ReplyOptions, Sendable } from "../types/core.ts"
import type { PluginCleanupEntry, PluginExtensions, PluginOptions, PluginRule, PluginTask } from "../types/plugins.ts"
import type { MiaoCommon, MiaoModule } from "../types/optional.ts"

let Common: MiaoCommon | undefined
try {
  const name: string = "#miao"
  const miao: MiaoModule = await import(name)
  Common = miao.Common
} catch {}

const SymbolTimeout = Symbol("Timeout")
const SymbolResolve = Symbol("Resolve")
export type PluginContext = FrameworkEvent & {
  [SymbolTimeout]?: NodeJS.Timeout | undefined
  [SymbolResolve]?: ((event: FrameworkEvent | false) => void) | undefined
}
const stateArr: Record<string, Record<string, PluginContext>> = {}
/** 显式登记的初始化资源回收配置，仅供插件加载器识别。 */
export const PluginCleanup = Symbol("PluginCleanup")

interface plugin<Event extends FrameworkEvent = PluginEvent> extends PluginExtensions {}
class plugin<Event extends FrameworkEvent = PluginEvent> {
  declare name: string
  declare dsc: string
  declare event: string
  declare priority: number
  declare task: PluginTask | PluginTask[]
  declare rule: PluginRule[]
  declare handler: PluginOptions["handler"]
  declare namespace: string | undefined
  declare e: Event
  declare user_id: ID | undefined
  declare group_id: ID | null | undefined
  declare self_id: ID | undefined
  declare [PluginCleanup]: PluginCleanupEntry[] | undefined
  /**
   * @param name 插件名称
   * @param dsc 插件描述
   * @param handler handler配置
   * @param handler.key handler支持的事件key
   * @param handler.fn handler的处理func
   * @param namespace namespace，设置handler时建议设置
   * @param event 执行事件，默认message
   * @param priority 优先级，数字越小优先级越高
   * @param rule
   * @param rule.reg 命令正则
   * @param rule.fnc 命令执行方法
   * @param rule.event 执行事件，默认message
   * @param rule.log  false时不显示执行日志
   * @param rule.permission 权限 master,owner,admin,all
   * @param task
   * @param task.name 定时任务名称
   * @param task.cron 定时任务cron表达式
   * @param task.fnc 定时任务方法名
   * @param task.log  false时不显示执行日志
   */
  constructor({
    name = "your-plugin",
    dsc = "无",
    handler,
    namespace,
    event = "message",
    priority = 5000,
    task = { name: "", fnc: "", cron: "" },
    rule = [],
  }: PluginOptions) {
    /** 插件名称 */
    this.name = name
    /** 插件描述 */
    this.dsc = dsc
    /** 监听事件，默认message https://oicqjs.github.io/oicq/#events */
    this.event = event
    /** 优先级 */
    this.priority = priority
    /** 定时任务，可以是数组 */
    this.task = task
    /** 命令规则 */
    this.rule = rule

    if (handler) {
      this.handler = handler
      this.namespace = namespace || ""
    }
  }

  /**
   * @param msg 发送的消息
   * @param quote 是否引用回复
   * @param data.recallMsg 群聊是否撤回消息，0-120秒，0不撤回
   * @param data.at 是否at用户
   */
  reply(msg: Sendable = "", quote = false, data: ReplyOptions = {}) {
    if (!this.e?.reply || !msg) return false
    return this.e.reply(msg, quote, data)
  }

  /**
   * 在 init 中登记资源回收，热更新失败时可恢复已停止的资源。
   * 初始化完成后，加载器仅管理此处显式登记的资源。
   * @param {function(): (void|Promise<void>)} dispose 卸载时停止资源并等待正在执行的操作结束
   * @param {function(): (void|Promise<void>)} [restore] 热更新失败时恢复资源
   */
  addCleanup(dispose: () => MaybePromise<unknown>, restore?: () => MaybePromise<unknown>) {
    if (typeof dispose !== "function" || (restore !== undefined && typeof restore !== "function"))
      throw new TypeError("插件资源回收与恢复必须为函数")
    ;(this[PluginCleanup] ??= []).push({ dispose, restore, active: true })
  }

  conKey(isGroup = false) {
    return `${this.name}.${this.self_id || this.e.self_id}.${isGroup ? this.group_id || this.e.group_id : this.user_id || this.e.user_id}`
  }

  /**
   * @param type 执行方法
   * @param isGroup 是否群聊
   * @param time 操作时间
   * @param timeout 操作超时回复
   */
  setContext(type: string, isGroup?: boolean, time = 120, timeout: Sendable = "操作超时已取消") {
    const key = this.conKey(isGroup)
    const states = (stateArr[key] ??= {})
    const oldContext = states[type]
    if (oldContext) {
      clearTimeout(oldContext[SymbolTimeout])
      oldContext[SymbolResolve]?.(false)
    }

    const context: Event & PluginContext = this.e
    states[type] = context
    if (time)
      context[SymbolTimeout] = setTimeout(() => {
        const current = stateArr[key]
        if (current?.[type] !== context) return
        const resolve = context[SymbolResolve]
        delete current[type]
        if (!Object.keys(current).length) delete stateArr[key]
        resolve ? resolve(false) : this.reply(timeout, true)
      }, time * 1000)
    return context
  }

  getContext(type: string, isGroup?: boolean): (Event & PluginContext) | undefined
  getContext(type?: false | undefined, isGroup?: boolean): Record<string, Event & PluginContext> | undefined
  getContext(type: string | false | undefined, isGroup?: boolean): unknown {
    if (type) return stateArr[this.conKey(isGroup)]?.[type]
    return stateArr[this.conKey(isGroup)]
  }

  finish(type: string, isGroup?: boolean) {
    const key = this.conKey(isGroup)
    const states = stateArr[key]
    const context = states?.[type]
    if (context) {
      clearTimeout(context[SymbolTimeout])
      delete states[type]
      if (!Object.keys(states).length) delete stateArr[key]
    }
  }

  awaitContext(...args: [isGroup?: boolean, time?: number, timeout?: Sendable]) {
    return new Promise<FrameworkEvent | false>(
      resolve => (this.setContext("resolveContext", ...args)[SymbolResolve] = resolve),
    )
  }

  resolveContext(context?: PluginContext) {
    for (const isGroup of [false, true])
      if (this.getContext("resolveContext", isGroup) === context)
        this.finish("resolveContext", isGroup)
    context?.[SymbolResolve]?.(this.e)
  }

  async renderImg(plugin: string, tpl: string, data?: unknown, cfg?: object) {
    return (Common as MiaoCommon).render(plugin, tpl, data, { ...cfg, e: this.e })
  }
}
export default plugin
