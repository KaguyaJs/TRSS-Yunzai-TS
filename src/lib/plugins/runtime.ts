/**
 * plugin的runtime，可通过e.runtime访问
 *
 * 提供一些常用的运行时变量、方法及model获取
 * 降低对目录结构的依赖
 */
import lodash from "../modules/lodash/index.ts"
import { bind } from "../../bindings.ts"
import fs from "node:fs/promises"
import common from "../common/common.ts"
import cfg from "../config/config.ts"
import puppeteer from "../puppeteer/puppeteer.ts"
import Handler from "./handler.ts"
import type { FrameworkEvent } from "../types/events.ts"
import type { ID, MaybePromise, Reply } from "../types/core.ts"
import type { MiaoModule, MiaoVersion, MysApiClass, MysApiOptions, MysInfoClass, MysInfoModel, NoteUserModel } from "../types/optional.ts"
import type { RenderData } from "../types/renderer.ts"

interface RuntimeRenderData extends RenderData { _htmlPath: string; _plugin: string }
interface RuntimeRenderOptions {
  retType?: "msgId" | "base64" | undefined
  recallMsg?: number | undefined
  beforeRender?: ((input: { data: RuntimeRenderData }) => RuntimeRenderData | void | false) | undefined
}

type NoteUserClass = { create(e: FrameworkEvent): MaybePromise<NoteUserModel | false | undefined> }
let gsCfg: unknown, MysApi: MysApiClass | undefined, MysInfo: MysInfoClass | undefined, NoteUser: NoteUserClass | undefined, MysUser: unknown, Version: MiaoVersion | undefined
try {
  const models = new URL("../../../plugins/genshin/model", import.meta.url).href
  gsCfg = (await import(`${models}/gsCfg.js`)).default
  MysApi = (await import(`${models}/mys/mysApi.js`)).default
  MysInfo = (await import(`${models}/mys/mysInfo.js`)).default
  NoteUser = (await import(`${models}/mys/NoteUser.js`)).default
  MysUser = (await import(`${models}/mys/MysUser.js`)).default
} catch {}
try {
  const name: string = "#miao"
  const miao: MiaoModule = await import(name)
  Version = miao.Version
} catch {}

/**
 * 常用的处理方法
 */

export default class Runtime {
  declare e: FrameworkEvent
  declare _mysInfo: Record<string, MysInfoModel | false>
  declare handler: Pick<typeof Handler, "has" | "call" | "callAll">

  constructor(e: FrameworkEvent) {
    this.e = e
    this._mysInfo = {}

    this.handler = {
      has: Handler.has,
      call: Handler.call,
      callAll: Handler.callAll,
    }
  }

  get uid() {
    return this.user?.uid
  }

  get hasCk() {
    return this.user?.hasCk
  }

  get user() {
    return this.e.user
  }

  get cfg() {
    return cfg
  }

  get gsCfg() {
    return gsCfg
  }

  get common() {
    return common
  }

  get puppeteer() {
    return puppeteer
  }

  get MysInfo() {
    return MysInfo
  }

  get NoteUser() {
    return NoteUser
  }

  get MysUser() {
    return MysUser
  }

  async initUser() {
    let e = this.e
    let user = await (NoteUser as NoteUserClass).create(e)
    if (user) {
      e.user = new Proxy(user, {
        get(self, key, receiver) {
          let game = e.game
          let fnMap: Record<string, "getUid" | "getUidList" | "getMysUser" | "getCkUidList"> = {
            uid: "getUid",
            uidList: "getUidList",
            mysUser: "getMysUser",
            ckUidList: "getCkUidList",
          }
          const method = fnMap[key as string]
          if (method) {
            return self[method](game)
          }
          if (key === "uidData") {
            return self.getUidData("", game)
          }
          if (
            [
              "getUid",
              "getUidList",
              "getMysUser",
              "getCkUidList",
              "getUidMapList",
              "getGameDs",
            ].includes(key as string)
          ) {
            return (_game?: string, arg2?: unknown) => {
              return (self[key as string] as (...args: unknown[]) => unknown)(_game || game, arg2)
            }
          }
          if (["getUidData", "hasUid", "addRegUid", "delRegUid", "setMainUid"].includes(key as string)) {
            return (uid: ID, _game = "") => {
              return (self[key as string] as (...args: unknown[]) => unknown)(uid, _game || game)
            }
          }
          return Reflect.get(self, key)
        },
      })
    }
  }

  /**
   * 获取MysInfo实例
   *
   * @param targetType all: 所有用户均可， cookie：查询用户必须具备Cookie
   * @returns {Promise<boolean|MysInfo>}
   */
  async getMysInfo(targetType = "all") {
    if (!this._mysInfo[targetType]) {
      this._mysInfo[targetType] = await (MysInfo as MysInfoClass).init(
        this.e,
        targetType === "cookie" ? "detail" : "roleIndex",
      )
    }
    return this._mysInfo[targetType] as MysInfoModel | false
  }

  async getUid() {
    return await (MysInfo as MysInfoClass).getUid(this.e)
  }

  /**
   * 获取MysApi实例
   *
   * @param targetType all: 所有用户均可， cookie：查询用户必须具备Cookie
   * @param option MysApi option
   * @param isSr 是否为星穹铁道
   * @returns {Promise<boolean|MysApi>}
   */
  async getMysApi(targetType = "all", option: MysApiOptions = {}, isSr = false) {
    let mys = await this.getMysInfo(targetType)
    if (mys && mys.uid && mys.ckInfo?.ck) {
      if (isSr) option.game = "sr"
      return new (MysApi as MysApiClass)(mys.uid, mys.ckInfo.ck, option)
    }
    return false
  }

  /**
   * 生成MysApi实例
   * @param uid
   * @param ck
   * @param option
   * @param isSr 是否为星穹铁道
   * @returns {MysApi}
   */
  createMysApi(uid: ID, ck: string, option?: MysApiOptions, isSr = false) {
    if (isSr) (option as MysApiOptions).game = "sr"
    return new (MysApi as MysApiClass)(uid, ck, option)
  }

  /**
   *
   * @param plugin plugin key
   * @param path html文件路径，相对于plugin resources目录
   * @param data 渲染数据
   * @param cfg 渲染配置
   * @param cfg.retType 返回值类型
   * * default/空：自动发送图片，返回true
   * * msgId：自动发送图片，返回msg id
   * * base64: 不自动发送图像，返回图像base64数据
   * @param cfg.beforeRender({data}) 可改写渲染的data数据
   * @returns {Promise<boolean>}
   */
  async render(plugin: string, path: string, data: RenderData = {}, cfg: RuntimeRenderOptions = {}) {
    // 处理传入的path
    path = path.replace(/.html$/, "")
    let paths = lodash.filter(path.split("/"), p => !!p)
    path = paths.join("/")
    // 创建目录
    await Bot.mkdir(`temp/html/${plugin}/${path}`)
    // 自动计算pluResPath
    let pluResPath = `../../../${lodash.repeat("../", paths.length)}plugins/${plugin}/resources/`
    let miaoResPath = `../../../${lodash.repeat("../", paths.length)}plugins/miao-plugin/resources/`
    const layoutPath = process.cwd() + "/plugins/miao-plugin/resources/common/layout/"
    // 渲染data
    let renderData: RuntimeRenderData = {
      sys: {
        scale: 1,
      },
      /** miao 相关参数 **/
      copyright: `Created By TRSS-Yunzai<span class="version">${Version?.yunzai}</span> `,
      _res_path: pluResPath,
      _miao_path: miaoResPath,
      _tpl_path: process.cwd() + "/plugins/miao-plugin/resources/common/tpl/",
      defaultLayout: layoutPath + "default.html",
      elemLayout: layoutPath + "elem.html",

      ...data,

      /** 默认参数 **/
      _plugin: plugin,
      _htmlPath: path,
      pluResPath,
      tplFile: `./plugins/${plugin}/resources/${path}.html`,
      saveId: data.saveId || data.save_id || paths[paths.length - 1],
    }
    // 处理beforeRender
    if (cfg.beforeRender) {
      renderData = cfg.beforeRender({ data: renderData }) || renderData
    }
    // 保存模板数据
    if (process.argv.includes("dev")) {
      // debug下保存当前页面的渲染数据，方便模板编写与调试
      // 由于只用于调试，开发者只关注自己当时开发的文件即可，暂不考虑app及plugin的命名冲突
      const saveDir = `temp/ViewData/${plugin}`
      await Bot.mkdir(saveDir)
      const file = `${saveDir}/${renderData._htmlPath.split("/").join("_")}.json`
      await fs.writeFile(file, JSON.stringify(renderData))
    }
    // 截图
    const base64 = await puppeteer.screenshot(`${plugin}/${path}`, renderData)
    if (cfg.retType === "base64") {
      return base64
    }
    let ret: Awaited<ReturnType<Reply>> = true
    if (base64) {
      if (cfg.recallMsg) {
        ret = await (this.e.reply as Reply)(base64, false, {})
      } else {
        ret = await (this.e.reply as Reply)(base64)
      }
    }
    return cfg.retType === "msgId" ? ret : true
  }

  static async init(e: FrameworkEvent) {
    await (MysInfo as MysInfoClass).initCache()
    e.runtime = new Runtime(e)
    await e.runtime.initUser()
    return e.runtime
  }
}

if (!MysInfo || !NoteUser) Runtime.init = async e => (e.runtime = new Runtime(e))
bind.runtime(Runtime)
