export let Bot;
export let logger;
export let redis;
export let cfg;
export let PluginsLoader;
export let Runtime;
export let renderer;
export let puppeteer;
export let util;
export const bind = {
    bot(value) { Bot = globalThis.Bot = value; },
    logger(value) { logger = globalThis.logger = value; },
    redis(value) { redis = globalThis.redis = value; },
    config(value) { cfg = value; },
    plugins(value) { PluginsLoader = value; },
    runtime(value) { Runtime = value; },
    renderer(value) { renderer = value; },
    puppeteer(value) { puppeteer = value; },
    util(value) { util = value; },
};
