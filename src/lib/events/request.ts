import EventListener from "../listener/listener.ts"
import type { FrameworkEvent } from "../types/events.ts"

/**
 * 监听群聊消息
 */
export default class requestEvent extends EventListener {
  constructor() {
    super({ event: "request" })
  }

  async execute(e: FrameworkEvent) {
    this.plugins.deal(e)
  }
}
