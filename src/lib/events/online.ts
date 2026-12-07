import EventListener from "../listener/listener.ts"

/**
 * 监听上线事件
 */
export default class onlineEvent extends EventListener {
  constructor() {
    super({
      event: "online",
      once: true,
    })
  }

  async execute() {
    logger.mark("----^_^----")
  }
}
