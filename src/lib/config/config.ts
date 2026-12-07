import YAML from "yaml"
import { bind } from "../../bindings.ts"
import fs from "node:fs"
import chokidar from "chokidar"
import _ from "../modules/lodash/index.ts"
import EventEmitter from "node:events"
import type { FSWatcher as ChokidarWatcher } from "chokidar"
import type { ConfigMap, GroupConfig, OtherConfig, PackageInfo } from "../types/config.ts"
import type { ID } from "../types/core.ts"

interface Cfg extends ConfigMap {}

/** 配置文件 */
class Cfg {
  declare config: Record<string, unknown>
  declare watcher: Record<string, ChokidarWatcher>
  declare _package: PackageInfo | undefined
  constructor() {
    this.config = {}
    this.watcher = {}
    this.initCfg()

    if (this.getAllCfg("bot").file_watch === false) {
      class FSWatcher extends EventEmitter {
        constructor() {
          super()
        }
        override on() {
          return this
        }
        override addListener() {
          return this
        }
        start() {}
        close() {}
        ref() {
          return this
        }
        unref() {
          return this
        }
      }
      const watch = new FSWatcher()
      Object.assign(fs, { watch: () => watch })
      Object.assign(chokidar, { watch: () => watch, FSWatcher })

      for (const i in this.watcher) {
        this.watcher[i]?.close()
        delete this.watcher[i]
      }
      this.watch = () => {}
    }

    return new Proxy(this, {
      get: (target, prop) => Reflect.get(target, prop) ?? target.getAllCfg(String(prop)),
    })
  }

  /** 初始化配置 */
  initCfg() {
    const path = "config/config/"
    const pathDef = "config/default_config/"
    const filesDef = fs.readdirSync(pathDef)
    if (fs.existsSync(path)) {
      const files = fs.readdirSync(path)
      for (const i of filesDef)
        if (!files.includes(i)) fs.copyFileSync(`${pathDef}${i}`, `${path}${i}`)
    } else fs.cpSync(pathDef, path, { recursive: true })
  }

  /** 主人账号 */
  get masterQQ() {
    const other = this.getAllCfg("other")
    if (other.masterQQs) return other.masterQQs
    let masterQQ = other.masterQQ || []

    if (!Array.isArray(masterQQ)) masterQQ = [masterQQ]

    return ((this.config["config.other"] as OtherConfig).masterQQs = masterQQ.map(i => Number(i) || i))
  }

  /** Bot账号:[主人帐号] */
  get master() {
    const other = this.getAllCfg("other")
    if (other.masters) return other.masters
    let master = other.master || []

    if (!Array.isArray(master)) master = [master]

    const masters: Record<string, string[]> = {}
    for (const item of master) {
      const parts = item.split(":")
      const bot_id = parts.shift() ?? ""
      const user_id = parts.join(":")
      const users = masters[bot_id]
      if (Array.isArray(users)) users.push(user_id)
      else masters[bot_id] = [user_id]
    }
    return ((this.config["config.other"] as OtherConfig).masters = masters)
  }

  /** 机器人账号 */
  get uin() {
    return Object.keys(this.master)
  }
  get qq() {
    return this.uin
  }

  /** package.json */
  get package() {
    if (this._package) return this._package
    return (this._package = JSON.parse(fs.readFileSync("package.json", "utf8")))
  }

  /** 群配置 */
  getGroup(bot_id: ID = "", group_id: ID = ""): GroupConfig {
    const config = this.getAllCfg("group")
    return {
      ...config.default,
      ...config[`${bot_id}:default`],
      ...config[group_id],
      ...config[`${bot_id}:${group_id}`],
    }
  }

  /** other配置 */
  getOther() {
    return this.getAllCfg("other")
  }

  /**
   * @param app  功能
   * @param name 配置文件名称
   */
  getdefSet<K extends keyof ConfigMap>(name: K): ConfigMap[K] | undefined
  getdefSet(name: string): Record<string, unknown> | undefined
  getdefSet(name: string): unknown {
    return this.getYaml("default_config", name)
  }

  /** 用户配置 */
  getConfig<K extends keyof ConfigMap>(name: K): ConfigMap[K] | undefined
  getConfig(name: string): Record<string, unknown> | undefined
  getConfig(name: string): unknown {
    return this.getYaml("config", name)
  }

  getAllCfg<K extends keyof ConfigMap>(name: K): ConfigMap[K]
  getAllCfg(name: string): Record<string, unknown>
  getAllCfg(name: string) {
    return {
      ...this.getdefSet(name),
      ...this.getConfig(name),
    }
  }

  /**
   * 获取配置yaml
   * @param type 默认配置-defSet，用户配置-config
   * @param name 名称
   */
  getYaml<K extends keyof ConfigMap>(type: string, name: K): ConfigMap[K] | undefined
  getYaml(type: string, name: string): Record<string, unknown> | undefined
  getYaml(type: string, name: string): unknown {
    const key = `${type}.${name}`
    if (key in this.config) return this.config[key]
    const file = `config/${type}/${name}.yaml`

    try {
      this.config[key] = YAML.parse(fs.readFileSync(file, "utf8"))
    } catch (err) {
      Bot.makeLog("trace", ["读取配置文件", file, "错误", err], "Config")
      return (this.config[key] = undefined)
    }

    this.watch(file, name, type)
    return this.config[key]
  }

  /** 监听配置文件 */
  watch(file: string, name: string, type = "default_config") {
    const key = `${type}.${name}`
    if (this.watcher[key]) return

    const watcher = (this.watcher[key] = chokidar.watch(file))
    watcher.on(
      "change",
      _.debounce(() => {
        delete this.config[key]
        if (typeof Bot !== "object") return
        Bot.makeLog("mark", `[修改配置文件][${type}][${name}]`, "Config")
        if (`change_${name}` in this) {
          const handler = Reflect.get(this, `change_${name}`) as () => unknown
          handler.call(this)
        }
      }, 5000),
    )
  }

  async change_bot() {
    /** 修改日志等级 */
    ;(await import("./log.ts")).default()
  }
}
const config = new Cfg()
bind.config(config)
export default config
