import cfg from "../../lib/config/config.ts"
import { ulid } from "ulid"
import type { BotSocket } from "../../lib/bot.ts"
import type { FileTypeInput, ForwardNode, ID, MessageElement, Sendable } from "../../lib/types/core.ts"
import type { Client, ContactInfo, FrameworkEvent } from "../../lib/types/events.ts"
import { parsePacket } from "../../lib/types/protocol.ts"
import type { AdapterContext, ApiPayload, GroupContact, PacketBody, UserContact, WebSocketData, WireElement, WireReply, WireSend } from "../../lib/types/protocol.ts"

type WeChatUser = UserContact & { "wx.avatar"?: string; user_name?: string; user_remark?: string; user_displayname?: string }
type WeChatGroup = GroupContact & { "wx.avatar"?: string }
interface WeChatActions {
  get_self_info: WeChatUser
  get_version: { impl?: string; version?: string }
  get_friend_list: WeChatUser[]
  get_user_info: WeChatUser
  get_group_list: WeChatGroup[]
  get_group_info: WeChatGroup
  get_group_member_list: WeChatUser[]
  get_group_member_info: WeChatUser
  upload_file: { file_id: ID }
}
type WeChatReply<T> = WireReply<T> & (T extends object ? Partial<T> : object)
type WeChatClient = Client & {
  ws: BotSocket
  info: Partial<WeChatUser>
  version?: { impl?: string; version?: string; id: string; name: string }
  sendApi<Key extends string>(action: Key, params?: PacketBody): Promise<WeChatReply<ApiPayload<WeChatActions, Key>>>
  getFriendMap(): Promise<Map<ID, ContactInfo>>
  getGroupMemberMap(): Promise<unknown>
}
type WeChatContext = AdapterContext<WeChatClient>
interface WeChatPacket extends Omit<FrameworkEvent, "message" | "bot"> {
  raw: string
  id?: ID
  type?: string
  detail_type: string
  alt_message?: string
  message: WireElement<PacketBody>[] | MessageElement[]
  self?: { user_id: ID }
  time?: number
  status: { bots: { self: { user_id: ID } }[] }
  bot?: WeChatClient
  echo?: string
}
type WeChatEvent = WeChatPacket & WeChatContext

Bot.adapter.push(
  new (class ComWeChatAdapter {
    id = "WeChat"
    name = "ComWeChat"
    path = this.name
    echo = new Map<string, PromiseWithResolvers<WireReply<unknown>>>()
    timeout = 60000

    makeLog(msg: unknown) {
      return Bot.String(msg).replace(/(base64:\/\/|"type":"data","data":").*?"/g, '$1..."')
    }

    sendApi<Key extends string>(data: Pick<WeChatContext, "self_id">, ws: BotSocket, action: Key, params: PacketBody = {}): Promise<WeChatReply<ApiPayload<WeChatActions, Key>>> {
      const echo = ulid()
      const request = { action, params, echo }
      ws.sendMsg(request)
      const cache = Promise.withResolvers<WireReply<unknown>>()
      this.echo.set(echo, cache)
      const timeout = setTimeout(() => {
        cache.reject(Bot.makeError("请求超时", request, { timeout: this.timeout }))
        Bot.makeLog("error", ["请求超时", request], data.self_id)
        ws.terminate()
      }, this.timeout)

      return cache.promise
        .then(data => {
          if (data.retcode !== 0) throw Bot.makeError(data.message, request, { error: data })
          return data.data
            ? new Proxy(data, {
                get: (target, prop) => (target.data as Record<PropertyKey, unknown>)[prop] ?? Reflect.get(target, prop),
              })
            : data
        })
        .finally(() => {
          clearTimeout(timeout)
          this.echo.delete(echo)
        }) as Promise<WeChatReply<ApiPayload<WeChatActions, Key>>>
    }

    async uploadFile(data: WeChatContext, input: FileTypeInput) {
      const file = await Bot.fileType(input, {
        http: true,
        size: 10485760,
      })
      const opts: PacketBody = { name: file.name }

      if (Buffer.isBuffer(file.buffer)) {
        opts.type = "data"
        opts.data = file.buffer.toString("base64")
      } else if ((file.buffer as string).match(/^https?:\/\//)) {
        opts.type = "url"
        opts.url = file.buffer
      } else {
        opts.type = "path"
        opts.path = file.buffer
      }

      Bot.makeLog("info", `上传文件：${this.makeLog(opts)}`, data.self_id)
      return data.bot.sendApi("upload_file", opts)
    }

    async makeMsg(data: WeChatContext, msg: Sendable, send: WireSend) {
      const msgs: unknown[] = []
      for (const part of Array.isArray(msg) ? msg : [msg]) {
        let i = part as WireElement
        if (typeof part !== "object") i = { type: "text", data: { text: part } }
        else if (!i.data) i = { type: i.type, data: { ...i, type: undefined } }
        if (i.data.file) i.data = { file_id: (await this.uploadFile(data, i.data as PacketBody & FileTypeInput)).file_id }

        switch (i.type) {
          case "text":
          case "image":
          case "file":
          case "wx.emoji":
          case "wx.link":
            break
          case "record":
          case "video":
            i.type = "file"
            break
          case "at":
            if (i.data.qq === "all") i = { type: "mention_all", data: {} }
            else i = { type: "mention", data: { user_id: i.data.qq } }
            break
          case "reply":
          case "button":
            continue
          case "node":
            await Bot.sendForwardMsg(send, i.data as PacketBody & ForwardNode[])
            continue
          case "raw":
            msgs.push(i.data)
            continue
            break
          default:
            i = { type: "text", data: { text: Bot.String(i) } }
        }
        msgs.push(i)
      }
      return msgs
    }

    async sendFriendMsg(data: WeChatContext, msg: Sendable): Promise<WireReply<unknown>> {
      const message = await this.makeMsg(data, msg, msg => this.sendFriendMsg(data, msg))
      Bot.makeLog(
        "info",
        `发送好友消息：${this.makeLog(message)}`,
        `${data.self_id} => ${data.user_id}`,
        true,
      )
      return data.bot.sendApi("send_message", {
        detail_type: "private",
        user_id: data.user_id,
        message,
      })
    }

    async sendGroupMsg(data: WeChatContext, msg: Sendable): Promise<WireReply<unknown>> {
      const message = await this.makeMsg(data, msg, msg => this.sendGroupMsg(data, msg))
      Bot.makeLog(
        "info",
        `发送群消息：${this.makeLog(message)}`,
        `${data.self_id} => ${data.group_id}`,
        true,
      )
      return data.bot.sendApi("send_message", {
        detail_type: "group",
        group_id: data.group_id,
        message,
      })
    }

    async getFriendArray(data: WeChatContext) {
      const array = []
      for (const i of (await data.bot.sendApi("get_friend_list")).data)
        array.push({
          ...i,
          nickname: i.user_remark === "null" ? i.user_displayname || i.user_name : i.user_remark,
        })
      return array
    }

    async getFriendList(data: WeChatContext) {
      const array = []
      for (const { user_id } of await this.getFriendArray(data)) array.push(user_id)
      return array
    }

    async getFriendMap(data: WeChatContext) {
      const map = new Map<ID, ContactInfo>()
      for (const i of await this.getFriendArray(data)) map.set(i.user_id, i)
      data.bot.fl = map
      return map
    }

    async getFriendInfo(data: WeChatContext) {
      const info = (
        await data.bot.sendApi("get_user_info", {
          user_id: data.user_id,
        })
      ).data
      data.bot.fl.set(data.user_id as ID, info)
      return info
    }

    async getGroupArray(data: WeChatContext) {
      return (await data.bot.sendApi("get_group_list")).data
    }

    async getGroupList(data: WeChatContext) {
      const array = []
      for (const { group_id } of await this.getGroupArray(data)) array.push(group_id)
      return array
    }

    async getGroupMap(data: WeChatContext) {
      const map = new Map<ID, ContactInfo>()
      for (const i of await this.getGroupArray(data)) map.set(i.group_id, i)
      data.bot.gl = map
      return map
    }

    async getGroupInfo(data: WeChatContext) {
      const info = (
        await data.bot.sendApi("get_group_info", {
          group_id: data.group_id,
        })
      ).data
      data.bot.gl.set(data.group_id as ID, info)
      return info
    }

    async getMemberArray(data: WeChatContext) {
      return (
        await data.bot.sendApi("get_group_member_list", {
          group_id: data.group_id,
        })
      ).data
    }

    async getMemberList(data: WeChatContext) {
      const array = []
      for (const { user_id } of await this.getMemberArray(data)) array.push(user_id)
      return array
    }

    async getMemberMap(data: WeChatContext) {
      const map = new Map<ID, ContactInfo>()
      for (const i of await this.getMemberArray(data)) map.set(i.user_id, i)
      data.bot.gml.set(data.group_id as ID, map)
      return map
    }

    async getGroupMemberMap(data: WeChatContext) {
      if (!cfg.bot.cache_group_member) return this.getGroupMap(data)
      for (const [group_id] of await this.getGroupMap(data)) {
        if (group_id === "filehelper") continue
        await this.getMemberMap({ ...data, group_id }).catch(() => {})
      }
    }

    async getMemberInfo(data: WeChatContext) {
      const info = (
        await data.bot.sendApi("get_group_member_info", {
          group_id: data.group_id,
          user_id: data.user_id,
        })
      ).data
      let gml = data.bot.gml.get(data.group_id as ID)
      if (!gml) {
        gml = new Map()
        data.bot.gml.set(data.group_id as ID, gml)
      }
      gml.set(data.user_id as ID, info)
      return info
    }

    pickFriend(data: WeChatContext, user_id: ID) {
      const i = {
        ...data.bot.fl.get(user_id),
        ...data,
        user_id,
      }
      return {
        ...i,
        sendMsg: this.sendFriendMsg.bind(this, i),
        sendFile: (file: FileTypeInput["file"], name?: string) => this.sendFriendMsg(i, segment.file(file, name)),
        getInfo: this.getFriendInfo.bind(this, i),
        async getAvatarUrl(this: { "wx.avatar"?: string; getInfo(): Promise<WeChatUser> }) {
          return this["wx.avatar"] || (await this.getInfo())["wx.avatar"]
        },
      }
    }

    pickMember(data: WeChatContext, group_id: ID, user_id: ID) {
      const i = {
        ...data.bot.gml.get(group_id)?.get(user_id),
        ...data,
        group_id,
        user_id,
      }
      return {
        ...this.pickFriend(i, user_id),
        ...i,
        getInfo: this.getMemberInfo.bind(this, i),
      }
    }

    pickGroup(data: WeChatContext, group_id: ID) {
      const i = {
        ...data.bot.gl.get(group_id),
        ...data,
        group_id,
      }
      return {
        ...i,
        sendMsg: this.sendGroupMsg.bind(this, i),
        sendFile: (file: FileTypeInput["file"], name?: string) => this.sendGroupMsg(i, segment.file(file, name)),
        getInfo: this.getGroupInfo.bind(this, i),
        async getAvatarUrl(this: { "wx.avatar"?: string; getInfo(): Promise<WeChatGroup> }) {
          return this["wx.avatar"] || (await this.getInfo())["wx.avatar"]
        },
        getMemberArray: this.getMemberArray.bind(this, i),
        getMemberList: this.getMemberList.bind(this, i),
        getMemberMap: this.getMemberMap.bind(this, i),
        pickMember: this.pickMember.bind(this, i, group_id),
      }
    }

    async connect(data: WeChatEvent, ws: BotSocket) {
      for (const bot of data.status.bots) data.self_id = bot.self.user_id

      const account: WeChatClient = {
        adapter: this,
        ws: ws,
        sendApi: this.sendApi.bind(this, data, ws) as WeChatClient["sendApi"],
        stat: { ...data.status, start_time: data.time },

        info: {},
        get uin() {
          return this.info.user_id
        },
        get nickname() {
          return this.info.user_name
        },
        get avatar() {
          return this.info["wx.avatar"]
        },

        pickFriend: this.pickFriend.bind(this, data),
        get pickUser() {
          return this.pickFriend
        },
        getFriendArray: this.getFriendArray.bind(this, data),
        getFriendList: this.getFriendList.bind(this, data),
        getFriendMap: this.getFriendMap.bind(this, data),
        fl: new Map(),

        pickMember: this.pickMember.bind(this, data),
        pickGroup: this.pickGroup.bind(this, data),
        getGroupArray: this.getGroupArray.bind(this, data),
        getGroupList: this.getGroupList.bind(this, data),
        getGroupMap: this.getGroupMap.bind(this, data),
        getGroupMemberMap: this.getGroupMemberMap.bind(this, data),
        gl: new Map(),
        gml: new Map(),
      }
      Bot[data.self_id] = account
      data.bot = Bot[data.self_id] as WeChatClient

      if (!Bot.uin.includes(data.self_id)) Bot.uin.push(data.self_id)

      data.bot.info = (await data.bot.sendApi("get_self_info").catch((error: { error: WireReply<WeChatUser> }) => error.error)).data
      data.bot.version = {
        ...(await data.bot.sendApi("get_version").catch((error: { error: WireReply<WeChatActions["get_version"]> }) => error.error)).data,
        id: this.id,
        name: this.name,
      }

      data.bot.getFriendMap()
      data.bot.getGroupMemberMap()

      Bot.makeLog(
        "mark",
        `${this.name}(${this.id}) ${data.bot.version.impl}-${data.bot.version.version} 已连接`,
        data.self_id,
      )
      Bot.em(`connect.${data.self_id}`, data as FrameworkEvent)
    }

    makeMessage(data: WeChatEvent) {
      data.post_type = data.type
      data.message_type = data.detail_type
      data.raw_message = data.alt_message

      data.sender = {
        ...data.bot.fl.get(data.user_id as ID),
        user_id: data.user_id,
      }

      const message: MessageElement[] = []
      for (const i of data.message as WireElement<PacketBody>[])
        switch (i.type) {
          case "mention":
            message.push({ type: "at", qq: i.data.user_id as ID })
            break
          case "mention_all":
            message.push({ type: "at", qq: "all" })
            break
          case "voice":
            message.push({ type: "record", ...i.data })
            break
          case "reply":
            message.push({ type: "reply", id: i.data.message_id as ID, user_id: i.data.user_id })
            break
          default:
            message.push({ type: i.type, ...i.data })
        }
      data.message = message

      switch (data.message_type) {
        case "private":
          Bot.makeLog(
            "info",
            `好友消息：${data.raw_message}`,
            `${data.self_id} <= ${data.user_id}`,
            true,
          )
          break
        case "group":
          Bot.makeLog(
            "info",
            `群消息：${data.raw_message}`,
            `${data.self_id} <= ${data.group_id}, ${data.user_id}`,
            true,
          )
          break
        default:
          Bot.makeLog("warn", `未知消息：${logger.magenta(data.raw)}`, data.self_id)
      }

      Bot.em(`${data.post_type}.${data.message_type}`, data as FrameworkEvent)
    }

    makeNotice(data: WeChatEvent) {
      data.post_type = data.type
      if (data.group_id) data.notice_type = "group"
      else data.notice_type = "friend"

      switch (data.detail_type) {
        case "private_message_delete":
          Bot.makeLog(
            "info",
            `好友消息撤回：${data.message_id}`,
            `${data.self_id} <= ${data.user_id}`,
            true,
          )
          data.sub_type = "recall"
          break
        case "group_message_delete":
          Bot.makeLog(
            "info",
            `群消息撤回：${data.operator_id} => ${data.user_id} ${data.message_id}`,
            `${data.self_id} <= ${data.group_id}`,
            true,
          )
          data.sub_type = "recall"
          break
        case "wx.get_private_file":
          Bot.makeLog(
            "info",
            `私聊文件：${data.file_name} ${data.file_length} ${data.md5}`,
            `${data.self_id} <= ${data.user_id}`,
            true,
          )
          break
        case "wx.get_group_file":
          Bot.makeLog(
            "info",
            `群文件：${data.file_name} ${data.file_length} ${data.md5}`,
            `${data.self_id} <= ${data.group_id}, ${data.user_id}`,
            true,
          )
          break
        case "wx.get_private_redbag":
          Bot.makeLog("info", `好友红包`, `${data.self_id} <= ${data.user_id}`, true)
          break
        case "wx.get_group_redbag":
          Bot.makeLog(
            "info",
            `群红包`,
            `${data.self_id} <= ${data.group_id}, ${data.user_id}`,
            true,
          )
          break
        case "wx.get_private_poke":
          data.operator_id = data.from_user_id
          data.target_id = data.user_id
          Bot.makeLog("info", `好友拍一拍：${data.operator_id} => ${data.target_id}`, data.self_id)
          break
        case "wx.get_group_poke":
          data.operator_id = data.from_user_id
          data.target_id = data.user_id
          Bot.makeLog(
            "info",
            `群拍一拍：${data.operator_id} => ${data.target_id}`,
            `${data.self_id} <= ${data.group_id}`,
            true,
          )
          break
        case "wx.get_private_card":
          Bot.makeLog(
            "info",
            `好友用户名片：${data.v3} ${data.v4} ${data.nickname} ${data.head_url} ${data.province} ${data.city} ${data.sex}`,
            `${data.self_id} <= ${data.user_id}`,
            true,
          )
          break
        case "wx.get_group_card":
          Bot.makeLog(
            "info",
            `群用户名片：${data.v3} ${data.v4} ${data.nickname} ${data.head_url} ${data.province} ${data.city} ${data.sex}`,
            `${data.self_id} <= ${data.group_id}, ${data.user_id}`,
            true,
          )
          break
        default:
          Bot.makeLog("warn", `未知通知：${logger.magenta(data.raw)}`, data.self_id)
      }
      if (!data.sub_type) data.sub_type = data.detail_type.split("_").pop()

      Bot.em(`${data.post_type}.${data.notice_type}.${data.sub_type}`, data as FrameworkEvent)
    }

    makeRequest(data: WeChatEvent) {
      data.post_type = data.type
      if (data.group_id) data.notice_type = "group"
      else data.notice_type = "friend"

      switch (data.detail_type) {
        case "wx.friend_request":
          Bot.makeLog(
            "info",
            `加好友请求：${data.v3} ${data.v4} ${data.nickname} ${data.content} ${data.province} ${data.city}`,
            `${data.self_id} <= ${data.user_id}`,
            true,
          )
          data.sub_type = "add"
          break
        default:
          Bot.makeLog("warn", `未知请求：${logger.magenta(data.raw)}`, data.self_id)
      }
      if (!data.sub_type) data.sub_type = data.detail_type.split("_").pop()

      Bot.em(`${data.post_type}.${data.request_type}.${data.sub_type}`, data as FrameworkEvent)
    }

    makeMeta(data: WeChatEvent, ws: BotSocket) {
      switch (data.detail_type) {
        case "heartbeat":
          break
        case "connect":
          break
        case "status_update":
          this.connect(data, ws)
          break
        default:
          Bot.makeLog("warn", `未知消息：${logger.magenta(data.raw)}`, data.self_id)
      }
    }

    message(raw: WebSocketData, ws: BotSocket) {
      let data: WeChatPacket
      try {
        data = {
          ...parsePacket<WeChatPacket>(raw),
          raw: Bot.String(raw),
        }
      } catch (err) {
        return Bot.makeLog("error", ["解码数据失败", raw, err])
      }

      if (data.self?.user_id) {
        data.self_id = data.self.user_id
      } else {
        data.self_id = data.id
      }

      if (data.type) {
        if (data.type !== "meta" && !Bot.uin.includes(data.self_id as ID)) {
          Bot.makeLog("warn", `找不到对应Bot，忽略消息：${logger.magenta(data.raw)}`, data.self_id)
          return false
        }
        data.bot = Bot[data.self_id as ID] as WeChatClient
        const event = data as WeChatEvent

        switch (data.type) {
          case "meta":
            return this.makeMeta(event, ws)
          case "message":
            return this.makeMessage(event)
          case "notice":
            return this.makeNotice(event)
          case "request":
            return this.makeRequest(event)
        }
      } else if (data.echo) {
        const cache = this.echo.get(data.echo)
        if (cache) return cache.resolve(data as WeChatPacket & WireReply<unknown>)
      }
      Bot.makeLog("warn", `未知消息：${logger.magenta(data.raw)}`, data.self_id)
    }

    load() {
      if (!Array.isArray(Bot.wsf[this.path])) Bot.wsf[this.path] = []
      Bot.wsf[this.path]?.push((ws, ...args) =>
        ws.on("message", data => Reflect.apply(this.message, this, [data, ws, ...args])),
      )
    }
  })(),
)
