import PluginsLoader from "../plugins/loader.ts"

export default class EventListener {
  declare prefix: string
  declare event: string | string[]
  declare once: boolean
  declare plugins: typeof PluginsLoader
  /**
   * 事件监听
   * @param data.prefix 事件名称前缀
   * @param data.event 监听的事件
   * @param data.once 是否只监听一次
   */
  constructor(data: { prefix?: string; event: string | string[]; once?: boolean }) {
    this.prefix = data.prefix || ""
    this.event = data.event
    this.once = data.once || false
    this.plugins = PluginsLoader
  }
}
