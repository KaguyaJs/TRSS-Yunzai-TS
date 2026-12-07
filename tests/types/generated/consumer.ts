import type { Plugin, MessageEvent, RedisClient, ID } from "../../../dist/index.js"
import type CompatibilityPlugin from "../../../dist/lib/plugins/plugin.js"

export class GeneratedConsumer extends plugin<MessageEvent> {
  who() {
    const id: ID = this.e.user_id
    return this.reply(segment.at(id))
  }
}

export function boundary(client: RedisClient, instance: Plugin<MessageEvent>): CompatibilityPlugin<MessageEvent> {
  void client.ping("types")
  return instance
}
