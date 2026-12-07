import fs from "node:fs/promises"
import YAML from "yaml"
import _ from "../modules/lodash/index.ts"
import chokidar from "chokidar"
import cfg from "../config/config.ts"
import util from "../util.ts"
import type { FSWatcher } from "chokidar"
import type { MaybePromise } from "../types/core.ts"

interface ConfigOptions {
  watch?: boolean | undefined
  replacer?: ((text: string) => MaybePromise<string>) | undefined
}
interface PluginConfig<T extends object> {
  config: T
  configSave(): Promise<void>
  configFile: string
  watcher?: FSWatcher | undefined
}
const map = new Map<string, PluginConfig<object>>()

/**
 * 监听配置文件变化
 * @this {object} config 配置对象
 * @this {string} configFile 配置文件路径
 */
export async function watcher(this: Pick<PluginConfig<object>, "config" | "configFile">) {
  try {
    logger.debug("配置文件", this.configFile, "发生变化")
    const configData = YAML.parse(await fs.readFile(this.configFile, "utf8"))
    _.merge(this.config, configData)
  } catch (err) {
    logger.error("配置文件", this.configFile, "读取失败", err)
  }
}

/**
 * 创建配置文件
 * @param {string} name 配置文件名
 * @param {object} config 配置文件默认值
 * @param {object} keep 保持不变的配置
 * @param {object} opts 配置选项
 * @param {boolean} opts.watch 是否监听配置文件变化
 * @param {function} opts.replacer 配置文本替换函数
 * @returns {Promise<{config: object, configSave: function}>}
 */
export default async function makeConfig<T extends object = Record<string, unknown>>(
  name: string, config: T = {} as T, keep: Partial<T> = {}, opts: ConfigOptions = {},
): Promise<PluginConfig<T>> {
  if (map.has(name)) return map.get(name) as PluginConfig<T>

  const configFile = `config/${name}.yaml`
  const configSave = util.debounce(
    typeof opts.replacer === "function"
      ? async () => fs.writeFile(configFile, await (opts.replacer as NonNullable<ConfigOptions["replacer"]>)(YAML.stringify(config)), "utf8")
      : () => fs.writeFile(configFile, YAML.stringify(config), "utf8"),
  )

  const ret: PluginConfig<T> = { config, configSave, configFile }
  map.set(name, ret)

  let configData
  try {
    configData = YAML.parse(await fs.readFile(configFile, "utf8"))
    _.merge(config, configData)
  } catch (err) {
    logger.debug("配置文件", configFile, "读取失败", err)
  }
  _.merge(config, keep)

  if (YAML.stringify(config) != YAML.stringify(configData)) await configSave()

  if (typeof opts.watch === "boolean" ? opts.watch : cfg.bot.file_watch)
    ret.watcher = chokidar.watch(configFile).on("change", _.debounce(watcher.bind(ret), 5000))

  return ret
}
