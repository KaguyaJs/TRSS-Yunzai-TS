import EventListener from "../listener/listener.ts"
import type { FrameworkEvent } from "../types/events.ts"

/**
 * 监听群聊消息
 */
export default class messageEvent extends EventListener {
  constructor() {
    super({ event: "message" })
  }

  async execute(e: FrameworkEvent) {
    this.plugins.deal(e)
  }
}
