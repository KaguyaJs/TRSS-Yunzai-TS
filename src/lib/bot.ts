import init from "./config/init.ts"
import cfg from "./config/config.ts"
import PluginsLoader from "./plugins/loader.ts"
import ListenerLoader from "./listener/loader.ts"
import { EventEmitter } from "events"
import util from "./util.ts"
import express from "express"
import compression from "compression"
import http from "node:http"
import { WebSocketServer } from "ws"
import fs from "node:fs/promises"
import fetch from "./modules/node-fetch/index.ts"
import { ulid } from "ulid"
import type { IncomingMessage } from "node:http"
import type { Server as HttpsServer } from "node:https"
import type { AddressInfo } from "node:net"
import type { Duplex } from "node:stream"
import type { Request, Response, NextFunction } from "express"
import type { WebSocket } from "ws"
import type { ID, FileDescriptor, FileInput, ForwardNode, NodeElement, Sendable, SendMessage, MaybePromise } from "./types/core.ts"
import type { Adapter, BotEventMap, BotExtensions, Client, ContactInfo, FrameworkEvent, Group } from "./types/events.ts"

type Accounts = Record<string, Client>
interface TypedSubscriptions {
  on<Key extends keyof BotEventMap>(name: Key, listener: (...args: BotEventMap[Key]) => void): BotManager
  once<Key extends keyof BotEventMap>(name: Key, listener: (...args: BotEventMap[Key]) => void): BotManager
}
export type BotManager = TypedSubscriptions & Yunzai & typeof util & BotExtensions & Accounts
export type BotSocket = WebSocket & { sendMsg(message: unknown): void }
type ConnectionRequest = IncomingMessage & { rid?: string; sid?: string; query?: Record<string, unknown> | undefined }
type AuthRequest = ConnectionRequest & Partial<Pick<Request, "ip" | "protocol" | "hostname" | "originalUrl" | "app" | "next" | "res">>
type WsHandler = (connection: BotSocket, req: ConnectionRequest, socket: Duplex, head: Buffer) => unknown
type ServedFile = FileDescriptor & { name: string; buffer: Buffer }
type UinArray = ID[] & { now?: ID | undefined; toJSON(): ID; toString(raw?: boolean, ...args: unknown[]): string }

declare global {
  namespace Express {
    interface Application { skip_auth?: string[]; quiet?: string[] }
    interface Request { rid?: string; sid?: string }
  }
}

/** 保留原始 ID，仅补充可无损往返的数字或字符串键 */
function getIdKeys(id: ID): ID[] {
  if (typeof id === "number" && Number.isSafeInteger(id)) return [id, String(id)]
  if (typeof id === "string") {
    const number = Number(id)
    if (Number.isSafeInteger(number) && String(number) === id) return [id, number]
  }
  return [id]
}

function findMapKey(map: Map<ID, unknown> | undefined, keys: ID[]) {
  return keys.find(id => map?.has(id))
}

export default class Yunzai extends EventEmitter {
  declare httpsServer: HttpsServer | undefined
  declare url: string
  declare server_listen_time: number | undefined
  stat = { start_time: Date.now() / 1000, online: 0 }
  bot = this
  bots: Accounts = {}
  uin: UinArray = Object.assign([] as ID[], {
    toJSON(this: UinArray): ID {
      if (!this.now) {
        switch (this.length) {
          case 0:
            return ""
          case 1:
          case 2:
            return this[this.length - 1] as ID
        }
        const array = this.slice(1)
        this.now = array[Math.floor(Math.random() * array.length)] as ID
        setTimeout(() => delete this.now, 60000)
      }
      return this.now
    },
    toString(this: UinArray, raw?: boolean, ...args: unknown[]): string {
      if (raw === true) return Reflect.apply(Reflect.get(this, "__proto__").toString, this, args)
      const id = this.toJSON()
      return Reflect.apply(id.toString, id, [raw, ...args])
    },
    includes(this: UinArray, value: ID) {
      return this.some(i => i == value)
    },
  })
  adapter = Object.defineProperty([] as Adapter[], "push", {
    configurable: true,
    writable: true,
    value(this: Adapter[], ...items: Adapter[]) {
      for (const item of items)
        if (!item?.path || !this.some(adapter => adapter.path === item.path))
          Array.prototype.push.call(this, item)
      return this.length
    },
  })

  express: ReturnType<typeof express> = Object.assign(express(), { skip_auth: ["/File"], quiet: [] })
    .use(this.serverAuth.bind(this))
    .use(compression())
    .use("/status", this.serverStatus.bind(this))
    .use(express.urlencoded({ extended: false }))
    .use(express.json())
    .use(express.raw())
    .use(express.text())
    .use(this.serverHandle.bind(this))
    .use("/exit", this.serverExit.bind(this))
    .use("/File", this.fileSend.bind(this))

  server = http
    .createServer(this.express)
    .on("error", err => {
      const key = `server${(err as NodeJS.ErrnoException).code}`
      const handler: unknown = Reflect.get(this, key)
      if (typeof handler === "function") return handler.call(this, err)
      util.makeLog("error", err, "Server")
    })
    .on("upgrade", this.wsConnect.bind(this))

  wss = new WebSocketServer({ noServer: true })
  wsf: Record<string, WsHandler[]> = Object.create(null)
  fs: Record<string, ServedFile | undefined> = Object.create(null)
  fileTimers = new Map<string, NodeJS.Timeout>()

  constructor() {
    super()
    return new Proxy(this.bots as this & Accounts, {
      get: (target, prop) => {
        const value: unknown = Reflect.get(this, prop) ?? Reflect.get(util, prop) ?? Reflect.get(target, prop)
        if (value !== undefined) return value
        for (const i of [this.uin.toString(), ...this.uin])
          if (target[i]?.[prop] !== undefined) {
            const account = target[i] as Client
            util.makeLog("trace", `因不存在 Bot.${prop as string} 而重定向到 Bot.${i}.${prop as string}`)
            const field = Reflect.get(account, prop) as { bind?: (receiver: Client) => unknown } | undefined
            if (typeof field?.bind === "function") return field.bind(account)
            return field
          }
        util.makeLog("trace", `不存在 Bot.${prop as string}`)
      },
    })
  }

  serverAuth(req: AuthRequest): this | false | void {
    if (this.stat.online !== 2) return this.once("online", this.serverAuth.bind(this, req))

    req.rid ??= `${req.ip}:${req.socket.remotePort}`
    req.sid ??= `${req.protocol}://${req.hostname}:${req.socket.localPort}${req.originalUrl}`
    if (!cfg.server.auth || !Object.keys(cfg.server.auth).length) return req.next?.()

    for (const i of req.app?.skip_auth || []) if ((req.originalUrl as string).startsWith(i)) return (req.next as NextFunction)()

    for (const i in cfg.server.auth) {
      if (
        req.headers[i.toLowerCase()] === cfg.server.auth[i] ||
        (req.query as Record<string, unknown>)[i] === cfg.server.auth[i]
      )
        continue
      req.res?.redirect(cfg.server.redirect)

      const msg: { headers: typeof req.headers; query?: unknown } = { headers: req.headers }
      if (Object.keys(req.query as object).length) msg.query = req.query
      util.makeLog(
        "error",
        ["HTTP", req.method, "请求", i, "鉴权失败", msg],
        `${req.sid} <≠ ${req.rid}`,
        true,
      )
      return false
    }
    req.next?.()
  }

  serverStatus(req: Request) {
    const res = req.res as Response
    res.type("json")
    res.send(
      JSON.stringify(process.report.getReport()).replace(
        /(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)/g,
        "[IPv4]",
      ),
    )
  }

  serverHandle(req: Request) {
    let quiet = false
    for (const i of req.app.quiet as string[])
      if (req.originalUrl.startsWith(i)) {
        quiet = true
        break
      }

    const msg: { headers: typeof req.headers; query?: unknown; body?: unknown } = { headers: req.headers }
    for (const i of ["query", "body"] as const) if (req[i] && Object.keys(req[i]).length) msg[i] = req[i]
    util.makeLog(
      quiet ? "debug" : "mark",
      ["HTTP", req.method, "请求", msg],
      `${req.sid} <= ${req.rid}`,
      true,
    )
    ;(req.next as NextFunction)()
  }

  async serverExit(req: Request) {
    if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.ip as string)) return
    this.exit(1)
  }

  wsConnect(req: ConnectionRequest, socket: Duplex, head: Buffer): this | Duplex | void {
    if (this.stat.online !== 2)
      return this.once("online", this.wsConnect.bind(this, req, socket, head))

    req.rid = `${req.socket.remoteAddress}:${req.socket.remotePort}-${req.headers["sec-websocket-key"]}`
    req.sid = `ws://${req.headers["x-forwarded-host"] || req.headers.host || `${req.socket.localAddress}:${req.socket.localPort}`}${req.url}`
    let url
    try {
      url = new URL(req.sid)
    } catch {
      socket.write("HTTP/1.1 400 Bad Request\r\n\r\n")
      return socket.destroy()
    }
    req.query = Object.fromEntries(url.searchParams.entries())
    if (this.serverAuth(req) === false) {
      socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n")
      return socket.destroy()
    }

    const msg: { headers: typeof req.headers; query?: typeof req.query } = { headers: req.headers }
    if (Object.keys(req.query).length) msg.query = req.query

    const path = url.pathname.split("/")[1] as string
    if (!(path in this.wsf)) {
      util.makeLog(
        "error",
        ["WebSocket 处理器", path, "不存在", msg],
        `${req.sid} <≠> ${req.rid}`,
        true,
      )
      socket.write("HTTP/1.1 404 Not Found\r\n\r\n")
      return socket.destroy()
    }

    this.wss.handleUpgrade(req, socket, head, connection => {
      const conn = connection as BotSocket
      util.makeLog("mark", ["建立连接", msg], `${req.sid} <=> ${req.rid}`, true)
      conn.on("error", (...args) => util.makeLog("error", args, `${req.sid} <=> ${req.rid}`, true))
      conn.on("close", () => {
        util.makeLog("mark", "断开连接", `${req.sid} <≠> ${req.rid}`, true)
        this.cleanupBotConnection(conn)
      })
      conn.on("message", msg =>
        util.makeLog("debug", ["消息", util.String(msg)], `${req.sid} <= ${req.rid}`, true),
      )
      conn.sendMsg = msg => {
        const outgoing = Buffer.isBuffer(msg) ? msg : util.String(msg)
        util.makeLog("debug", ["消息", outgoing], `${req.sid} => ${req.rid}`, true)
        return conn.send(outgoing)
      }
      for (const i of this.wsf[path] as WsHandler[]) i(conn, req, socket, head)
    })
  }

  async serverEADDRINUSE(err: unknown, https?: boolean) {
    util.makeLog(
      "error",
      ["监听端口", https ? (cfg.server.https as NonNullable<typeof cfg.server.https>).port : cfg.server.port, "错误", err],
      "Server",
    )
    if (https) return
    try {
      await fetch(`http://localhost:${cfg.server.port}/exit`, {
        headers: cfg.server.auth || undefined,
      } as RequestInit)
    } catch {}
    this.server_listen_time = (this.server_listen_time || 0) + 1
    await util.sleep(this.server_listen_time * 1000)
    this.server.listen(cfg.server.port)
  }

  serverError(err: unknown, req: Request, res: Response, next: NextFunction) {
    util.makeLog("error", ["HTTP", req.method, "请求错误", err], `${req.sid} <≠ ${req.rid}`, true)
    return res.end()
  }

  async serverLoad(https?: boolean) {
    const server = (https ? this.httpsServer : this.server) as typeof this.server
    const httpsConfig = cfg.server.https as NonNullable<typeof cfg.server.https>
    server.listen(https ? httpsConfig.port : cfg.server.port)
    try {
      await util.promiseEvent(server, "listening", https && "error")
    } catch (err) {
      return
    }
    const { address, port } = server.address() as AddressInfo
    util.makeLog(
      "mark",
      [
        `启动 HTTP${https ? "S" : ""} 服务器`,
        logger.green(`http${https ? "s" : ""}://[${address}]:${port}`),
      ],
      "Server",
    )
    this.url = (https && httpsConfig.url) || cfg.server.url
    for (const name of [404, "timeout"])
      this.fileToUrl(`resources/http/File/${name}.jpg`, { name, time: false, times: false })
  }

  async httpsLoad() {
    try {
      const httpsConfig = cfg.server.https as NonNullable<typeof cfg.server.https>
      this.httpsServer = (await import("node:https"))
        .createServer(
          {
            key: await fs.readFile(httpsConfig.key),
            cert: await fs.readFile(httpsConfig.cert),
          },
          this.express,
        )
        .on("error", err => {
          const key = `server${(err as NodeJS.ErrnoException).code}`
          const handler: unknown = Reflect.get(this, key)
          if (typeof handler === "function") return handler.call(this, err, true)
          util.makeLog("error", err, "Server")
        })
        .on("upgrade", this.wsConnect.bind(this))
      return this.serverLoad(true)
    } catch (err) {
      util.makeLog("error", ["创建 HTTPS 服务器错误", err], "Server")
    }
  }

  async run() {
    if (this.stat.online !== 0) return
    this.stat.online = 1
    await init()
    await this.serverLoad()
    if (cfg.server.https?.key && cfg.server.https.cert) await this.httpsLoad()
    await PluginsLoader.load()
    await ListenerLoader.load()

    this.stat.online = 2
    this.express.use((req: Request) => (req.res as Response).redirect(cfg.server.redirect)).use(this.serverError.bind(this))
    util.makeLog(
      "info",
      `连接地址：${logger.blue(`${this.url.replace(/^http/, "ws")}/`)}${logger.cyan(`[${Object.keys(this.wsf)}]`)}`,
      "WebSocket",
    )
    this.emit("online", this)
  }

  async fileToUrl(file: FileInput | FileDescriptor, opts: { name?: ID; time?: number | false; times?: number | false | null } = {}) {
    const {
      name,
      time = cfg.bot.file_to_url_time * 60000,
      times = cfg.bot.file_to_url_times,
    } = opts

    const entry =
      (typeof file === "object" && !Buffer.isBuffer(file) && { ...file }) ||
      (await util.fileType({ file: file as FileInput, name }, { http: true }))
    const descriptor = entry as FileDescriptor
    if (!Buffer.isBuffer(descriptor.buffer)) return descriptor.buffer
    descriptor.name = descriptor.name ? encodeURIComponent(descriptor.name) : ulid()
    const served = descriptor as ServedFile

    if (typeof times === "number") served.times = times
    this.fs[served.name] = served
    this.setFileTimeout(served.name, served, time)

    return new URL(`File/${served.name}`, this.url)
  }

  setFileTimeout(name: string, file: ServedFile, time: number | false) {
    const oldTimer = this.fileTimers.get(name)
    if (oldTimer) clearTimeout(oldTimer)
    this.fileTimers.delete(name)
    if (!time) return

    const timer = setTimeout(() => {
      if (this.fileTimers.get(name) !== timer || this.fs[name] !== file) return
      this.fileTimers.delete(name)
      this.expireFile(name, file)
    }, time)
    this.fileTimers.set(name, timer)
  }

  expireFile(name: string, file: ServedFile) {
    if (this.fs[name] !== file) return
    this.fs[name] = this.fs.timeout

    const oldTimer = this.fileTimers.get(name)
    if (oldTimer) clearTimeout(oldTimer)
    const timer = setTimeout(() => {
      if (this.fs[name] === this.fs.timeout) delete this.fs[name]
      if (this.fileTimers.get(name) === timer) this.fileTimers.delete(name)
    }, 60000)
    this.fileTimers.set(name, timer)
  }

  cleanupBotConnection(ws: WebSocket) {
    for (const [self_id, bot] of Object.entries(this.bots)) {
      if (bot.ws !== ws) continue
      delete this.bots[self_id]
      for (let i = this.uin.length - 1; i >= 0; i--)
        if (this.uin[i] == self_id) this.uin.splice(i, 1)
      if (this.uin.now == self_id) delete this.uin.now
    }
  }

  fileSend(req: Request) {
    const url = req.path.replace(/^\//, "")
    let file = (this.fs[url] || this.fs[404]) as ServedFile

    if (typeof file.times === "number") {
      if (file.times > 0) {
        file.times--
        if (file.times <= 0) this.expireFile(url, file)
      } else {
        this.expireFile(url, file)
        file = this.fs.timeout as ServedFile
      }
    }

    if (file.type?.mime) (req.res as Response).setHeader("Content-Type", file.type.mime)

    util.makeLog(
      "mark",
      `发送文件：${file.name}(${file.url} ${(file.buffer.length / 1024).toFixed(2)}KB)`,
      `${req.sid} => ${req.rid}`,
      true,
    )
    ;(req.res as Response).send(file.buffer)
  }

  prepareEvent(data: FrameworkEvent) {
    const account = this.bots[data.self_id as ID]
    if (!account) return
    if (!data.bot)
      Object.defineProperty(data, "bot", {
        value: account,
      })
    const bot = data.bot as Client

    if (data.user_id) {
      if (!data.friend)
        Object.defineProperty(data, "friend", {
          value: bot.pickFriend(data.user_id),
        })
      data.sender ||= { user_id: data.user_id }
      const friend = data.friend as NonNullable<FrameworkEvent["friend"]>
      data.sender.nickname ||= friend.name || friend.nickname
    }

    if (data.group_id) {
      if (!data.group)
        Object.defineProperty(data, "group", {
          value: bot.pickGroup(data.group_id),
        })
      const group = data.group as Group
      data.group_name ||= group.name || group.group_name
    }

    if (data.group && data.user_id) {
      if (!data.member)
        Object.defineProperty(data, "member", {
          value: data.group.pickMember(data.user_id),
        })
      const sender = data.sender as ContactInfo
      const member = data.member as NonNullable<FrameworkEvent["member"]>
      sender.nickname ||= member.name || member.nickname
      sender.card ||= member.card
    }

    if (bot.adapter?.id) data.adapter_id = bot.adapter.id
    if (bot.adapter?.name) data.adapter_name = bot.adapter.name

    for (const i of [data.friend, data.group, data.member]) {
      if (typeof i !== "object") continue
      i.sendFile ??= (file, name) => i.sendMsg(segment.file(file, name))
      i.makeForwardMsg ??= this.makeForwardMsg
      i.sendForwardMsg ??= msg => this.sendForwardMsg(msg => i.sendMsg(msg), msg)
      i.getInfo ??= () => (i.info || i) as ContactInfo
    }

    if (!data.reply) {
      if (data.group?.sendMsg) data.reply = data.group.sendMsg.bind(data.group)
      else if (data.friend?.sendMsg) data.reply = data.friend.sendMsg.bind(data.friend)
    }
  }

  em(name = "", data: FrameworkEvent = {}) {
    this.prepareEvent(data)
    while (true) {
      this.emit(name, data)
      const i = name.lastIndexOf(".")
      if (i === -1) break
      name = name.slice(0, i)
    }
  }

  getFriendArray() {
    const array = []
    for (const bot_id of this.uin)
      for (const [id, i] of (this.bots[bot_id] as Client).fl || []) array.push({ ...i, bot_id })
    return array
  }

  getFriendList() {
    const array: ID[] = []
    for (const bot_id of this.uin) array.push(...((this.bots[bot_id] as Client).fl?.keys() || []))
    return array
  }

  getFriendMap() {
    const map = new Map<ID, ContactInfo & { bot_id: ID }>()
    for (const bot_id of this.uin)
      for (const [id, i] of (this.bots[bot_id] as Client).fl || []) map.set(id, { ...i, bot_id })
    return map
  }
  get fl() {
    return this.getFriendMap()
  }

  getGroupArray() {
    const array = []
    for (const bot_id of this.uin)
      for (const [id, i] of (this.bots[bot_id] as Client).gl || []) array.push({ ...i, bot_id })
    return array
  }

  getGroupList() {
    const array: ID[] = []
    for (const bot_id of this.uin) array.push(...((this.bots[bot_id] as Client).gl?.keys() || []))
    return array
  }

  getGroupMap() {
    const map = new Map<ID, ContactInfo & { bot_id: ID }>()
    for (const bot_id of this.uin)
      for (const [id, i] of (this.bots[bot_id] as Client).gl || []) map.set(id, { ...i, bot_id })
    return map
  }
  get gl() {
    return this.getGroupMap()
  }
  get gml() {
    const map = new Map<ID, Map<ID, ContactInfo> & { bot_id: ID }>()
    for (const bot_id of this.uin)
      for (const [id, i] of (this.bots[bot_id] as Client).gml || [])
        map.set(id, Object.assign(new Map(i), { bot_id }))
    return map
  }

  pickFriend(user_id: ID, strict?: false): ReturnType<Client["pickFriend"]>
  pickFriend(user_id: ID, strict: boolean): ReturnType<Client["pickFriend"]> | false
  pickFriend(user_id: ID, strict?: boolean) {
    const keys = getIdKeys(user_id)
    const bot = this.bots[String(this.uin)]
    const id = findMapKey(bot?.fl, keys)
    if (id !== undefined) return (bot as Client).pickFriend(id)

    let user
    for (const bot_id of this.uin) {
      const id = findMapKey(this.bots[bot_id]?.fl, keys)
      if (id !== undefined) user = { bot_id, id }
    }

    if (!user) {
      for (const bot_id of this.uin) {
        for (const members of this.bots[bot_id]?.gml?.values() || []) {
          const id = findMapKey(members, keys)
          if (id !== undefined) {
            user = { bot_id, id }
            break
          }
        }
        if (user) break
      }
    }

    if (user) return (this.bots[user.bot_id] as Client).pickFriend(user.id)
    if (strict) return false
    if (typeof user_id === "string") user_id = keys[1] || user_id
    util.makeLog("debug", ["因不存在用户", user_id, "而随机选择Bot", this.uin.toJSON()])
    return (this.bots[String(this.uin)] as Client).pickFriend(user_id)
  }
  get pickUser() {
    return this.pickFriend
  }

  pickGroup(group_id: ID, strict?: false): Group
  pickGroup(group_id: ID, strict: boolean): Group | false
  pickGroup(group_id: ID, strict?: boolean) {
    const keys = getIdKeys(group_id)
    const bot = this.bots[String(this.uin)]
    const id = findMapKey(bot?.gl, keys)
    if (id !== undefined) return (bot as Client).pickGroup(id)

    let group
    for (const bot_id of this.uin) {
      const id = findMapKey(this.bots[bot_id]?.gl, keys)
      if (id !== undefined) group = { bot_id, id }
    }

    if (group) return (this.bots[group.bot_id] as Client).pickGroup(group.id)
    if (strict) return false
    if (typeof group_id === "string") group_id = keys[1] || group_id
    util.makeLog("debug", ["因不存在群", group_id, "而随机选择Bot", this.uin.toJSON()])
    return (this.bots[String(this.uin)] as Client).pickGroup(group_id)
  }

  pickMember(group_id: ID, user_id: ID) {
    return this.pickGroup(group_id).pickMember(user_id)
  }

  sendFriendMsg(bot_id: ID | undefined, user_id: Sendable, ...args: [] | Parameters<SendMessage>): ReturnType<SendMessage> {
    const send = args as Parameters<SendMessage>
    try {
      if (!bot_id) return this.pickFriend(user_id as ID).sendMsg(...send)

      if (this.uin.includes(bot_id) && this.bots[bot_id])
        return (this.bots[bot_id] as Client).pickFriend(user_id as ID).sendMsg(...send)

      if (!args.length && this.pickFriend(bot_id, true))
        return this.pickFriend(bot_id).sendMsg(user_id)

      const { promise, resolve, reject } = Promise.withResolvers<Awaited<ReturnType<SendMessage>>>()
      const listener = (data: { bot: Client }) => {
        resolve(data.bot.pickFriend(user_id as ID).sendMsg(...send))
        clearTimeout(timeout)
      }
      const timeout = setTimeout(() => {
        reject(Object.assign(Error("等待 Bot 上线超时"), { bot_id, user_id, args }))
        this.off(`connect.${bot_id}`, listener)
      }, 300000)
      this.once(`connect.${bot_id}`, listener)
      return promise
    } catch (err) {
      util.makeLog("error", ["发送好友消息错误", args, err], `${bot_id} => ${user_id}`, true)
    }
  }

  sendGroupMsg(bot_id: ID | undefined, group_id: Sendable, ...args: [] | Parameters<SendMessage>): ReturnType<SendMessage> {
    const send = args as Parameters<SendMessage>
    try {
      if (!bot_id) return this.pickGroup(group_id as ID).sendMsg(...send)

      if (this.uin.includes(bot_id) && this.bots[bot_id])
        return (this.bots[bot_id] as Client).pickGroup(group_id as ID).sendMsg(...send)

      if (!args.length && this.pickGroup(bot_id, true))
        return this.pickGroup(bot_id).sendMsg(group_id)

      const { promise, resolve, reject } = Promise.withResolvers<Awaited<ReturnType<SendMessage>>>()
      const listener = (data: { bot: Client }) => {
        resolve(data.bot.pickGroup(group_id as ID).sendMsg(...send))
        clearTimeout(timeout)
      }
      const timeout = setTimeout(() => {
        reject(Object.assign(Error("等待 Bot 上线超时"), { bot_id, group_id, args }))
        this.off(`connect.${bot_id}`, listener)
      }, 300000)
      this.once(`connect.${bot_id}`, listener)
      return promise
    } catch (err) {
      util.makeLog("error", ["发送群消息错误", args, err], `${bot_id} => ${group_id}`, true)
    }
  }

  getTextMsg(fnc: ((data: FrameworkEvent) => unknown) | Pick<FrameworkEvent, "self_id" | "user_id"> = () => true) {
    const match = typeof fnc === "function" ? fnc : (({ self_id, user_id }) =>
      (data: FrameworkEvent) => data.self_id == self_id && data.user_id == user_id)(fnc)

    const { promise, resolve } = Promise.withResolvers<string>()
    const listener = (data: FrameworkEvent & { message: NonNullable<FrameworkEvent["message"]> }) => {
      try {
        if (!match(data)) return

        let msg = ""
        for (const i of data.message) if (i.type === "text" && i.text) msg += i.text.trim()
        if (!msg) return

        resolve(msg)
        this.off("message", listener)
      } catch (err) {
        util.makeLog("error", err, data.self_id)
      }
    }
    this.on("message", listener)
    return promise
  }

  getMasterMsg() {
    return this.getTextMsg(data => cfg.master[data.self_id as ID]?.includes(String(data.user_id)))
  }

  async sendMasterMsg(msg: Sendable, bot_array: ID | ID[] = Object.keys(cfg.master), sleep = 5000) {
    const ret: Record<string, Record<string, ReturnType<SendMessage>>> = {}
    await Promise.allSettled(
      (Array.isArray(bot_array) ? bot_array : [bot_array]).map(async bot_id => {
        const recipients = (ret[bot_id] = {}) as Record<string, ReturnType<SendMessage>>
        for (const user_id of cfg.master[bot_id] || []) {
          recipients[user_id] = this.sendFriendMsg(bot_id, user_id, msg)
          if (sleep) await util.sleep(sleep, recipients[user_id])
        }
      }),
    )
    return ret
  }

  makeForwardMsg(msg: ForwardNode[]): NodeElement {
    return { type: "node", data: msg }
  }

  makeForwardArray(msg: Sendable = [], node: Omit<ForwardNode, "message"> = {}) {
    const forward = []
    for (const message of Array.isArray(msg) ? msg : [msg]) forward.push({ ...node, message })
    return this.makeForwardMsg(forward)
  }

  async sendForwardMsg<Result>(send: (message: Sendable) => MaybePromise<Result>, msg: ForwardNode | ForwardNode[]) {
    const messages = []
    for (const { message } of Array.isArray(msg) ? msg : [msg]) messages.push(await send(message))
    return messages
  }

  async redisExit() {
    if (!(typeof redis === "object" && redis.process)) return false
    const p = redis.process
    delete redis.process
    await util.sleep(
      5000,
      redis.save().catch(() => {}),
    )
    return p.kill()
  }

  /**
   * 进程退出清理
   *
   * 等待 Bot 的 exit 事件监听执行完毕，监听可以异步，超时后不再等待
   * @example Bot.once("exit", async reason => await browser.close())
   * @param reason 退出原因 exit | restart
   * @param ms 最长等待时间
   */
  async exitEvent(reason = "exit", ms = 10000) {
    const tasks = this.rawListeners("exit").map(fnc =>
      Promise.resolve()
        .then(() => fnc.call(this, reason))
        .catch(err => util.makeLog("error", err, `exit ${reason}`)),
    )
    if (!tasks.length) return
    let timer: NodeJS.Timeout | undefined
    await Promise.race([
      Promise.all(tasks).then(() => clearTimeout(timer)),
      new Promise<void>(resolve => {
        timer = setTimeout(() => {
          util.makeLog("warn", `退出清理超时：${tasks.length} 个任务未完成`, `exit ${reason}`)
          resolve()
        }, ms)
      }),
    ])
  }

  async exit(code = 0) {
    await this.exitEvent("exit")
    await this.redisExit()
    switch (global.start_type) {
      case "pm2":
        return util.exec("pnpm stop")
      case "external":
        return process.exit(255)
    }
    process.exit(code)
  }

  async restart() {
    await this.exitEvent("restart")
    await this.redisExit()

    /**
     * execve 会原地替换进程映像来完成重启（进程 ID 不变、无需进程托管），
     * 但它不触发任何退出事件，插件依赖进程退出的资源清理会被整个跳过，
     * 因此在退出事件的最后一步再执行，保证清理先于映像替换
     */
    if (process.platform !== "win32" && process.execve) {
      process.once("exit", () => {
        try {
          ;(process.execve as NonNullable<typeof process.execve>)(process.argv[0] as string, process.argv, process.env)
        } catch (err) {
          util.makeLog("error", ["execve 重启失败，请手动重启", err], "restart")
          /** 无进程托管的启动方式需要自行拉起新进程 */
          if (global.start_type === "internal")
            util.cmdStart(process.argv[0] as string, process.argv.slice(1))
        }
      })
      return process.exit()
    }

    switch (global.start_type) {
      case "pm2":
        await util.exec("pnpm run restart")
        break
      case "internal":
        util.cmdStart(process.argv[0] as string, process.argv.slice(1))
        break
    }
    process.exit()
  }
}
