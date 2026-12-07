import PluginJS from "../../../lib/plugins/plugin.js"
import { Plugin, type Client, type MessageEvent, type PluginOptions } from "trss-yunzai"
import { friend } from "../../../plugins/system/friend.js"
import { friend as FriendByName } from "trss-yunzai/plugins/system/friend.js"

declare module "trss-yunzai/lib/types/events.js" {
  interface EventExtensions { traceTag?: string }
  interface ClientExtensions { testAccountName?: string }
  interface BotExtensions { demoApi?: (tag: string) => void }
  interface BotEventMap { "demo.result": [result: { ok: boolean }] }
}
declare module "trss-yunzai/lib/types/core.js" { interface SegmentExtensions { demoSegment(value: string): { type: "demo"; value: string } } }
declare module "trss-yunzai/lib/types/plugins.js" { interface PluginExtensions { demoState?: { enabled: boolean } } }

export class External extends plugin<MessageEvent> {
  constructor() {
    super({ name: "external", priority: 10 } satisfies PluginOptions)
  }
  msg() {
    const tag: string | undefined = this.e.traceTag
    const account: Client = this.e.bot
    if (this.demoState?.enabled) Bot.demoApi?.("active")
    Bot.on("demo.result", result => logger.info(result.ok))
    return this.reply([segment.at(this.e.user_id), tag, account.testAccountName])
  }
}

const compatible: typeof PluginJS = plugin
void compatible
const fromPackage: typeof Plugin = PluginJS
const fromRelative: typeof FriendByName = friend
type IsAny<Value> = 0 extends 1 & Value ? true : false
const typedBridge: IsAny<typeof friend.prototype.accept> = false
void [fromPackage, fromRelative, typedBridge]

const custom = segment.custom("old", { type: "new" as const, enabled: false })
const actual: "new" = custom.type
void actual
