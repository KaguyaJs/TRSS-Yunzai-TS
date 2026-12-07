import type { Logger } from "./core.ts";
import type { BotManager } from "../bot.ts";
import type Plugin from "../plugins/plugin.ts";
import type RendererClass from "../renderer/Renderer.ts";
import type { segment as Segment } from "../modules/oicq/index.ts";
import type { RedisClient } from "../config/redis.ts";
declare global {
    var logger: Logger;
    var Bot: BotManager;
    var plugin: typeof Plugin;
    var Renderer: typeof RendererClass;
    var segment: typeof Segment;
    var redis: RedisClient;
    var start_type: "pm2" | "external" | "internal";
}
export {};
