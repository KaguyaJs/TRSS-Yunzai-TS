import type { BotManager } from "./lib/bot.ts"
import type { Logger } from "./lib/types/core.ts"
import type { RedisClient } from "./lib/config/redis.ts"
import type Config from "./lib/config/config.ts"
import type Loader from "./lib/plugins/loader.ts"
import type RuntimeClass from "./lib/plugins/runtime.ts"
import type Renderers from "./lib/renderer/loader.ts"
import type Puppeteer from "./lib/puppeteer/puppeteer.ts"
import type Util from "./lib/util.ts"

export let Bot: BotManager
export let logger: Logger
export let redis: RedisClient
export let cfg: typeof Config
export let PluginsLoader: typeof Loader
export let Runtime: typeof RuntimeClass
export type Runtime = InstanceType<typeof RuntimeClass>
export let renderer: typeof Renderers
export let puppeteer: typeof Puppeteer
export let util: typeof Util

export const bind = {
  bot(value: BotManager) { Bot = globalThis.Bot = value },
  logger(value: Logger) { logger = globalThis.logger = value },
  redis(value: RedisClient) { redis = globalThis.redis = value },
  config(value: typeof Config) { cfg = value },
  plugins(value: typeof Loader) { PluginsLoader = value },
  runtime(value: typeof RuntimeClass) { Runtime = value },
  renderer(value: typeof Renderers) { renderer = value },
  puppeteer(value: typeof Puppeteer) { puppeteer = value },
  util(value: typeof Util) { util = value },
}
