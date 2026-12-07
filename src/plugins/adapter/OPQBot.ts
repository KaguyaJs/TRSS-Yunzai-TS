import type { BotSocket } from "../../lib/bot.ts"
import type { ContactInfo, Client, FrameworkEvent } from "../../lib/types/events.ts"
import type { FileInput, ForwardNode, ID, MessageElement, Sendable } from "../../lib/types/core.ts"
import { parsePacket } from "../../lib/types/protocol.ts"
import type { AdapterContext, PacketBody, WebSocketData } from "../../lib/types/protocol.ts"

type OPQClient = Client & { ws: BotSocket }
interface OPQMessage {
  MsgHead: {
    MsgUid: ID
    MsgSeq: number
    MsgTime: number
    SenderUin: ID
    SenderNick: string
    GroupInfo: { GroupCard: string; GroupCode: ID; GroupName: string }
  }
  MsgBody: { Content?: string; AtUinLists?: { Uin: ID }[]; Images?: { Url: string }[] }
}
interface OPQEvent {
  EventName: string
  EventData: OPQMessage
  raw?: string
}
interface OPQPacket {
  raw: string
  CurrentQQ?: ID
  CurrentPacket?: OPQEvent
  ReqId?: number
  CgiBaseResponse?: { Ret: number; ErrMsg?: string }
  ResponseData?: unknown
  [field: string]: unknown
}
type OPQMessageEvent = FrameworkEvent & { event: OPQMessage; user_id: ID; sender: ContactInfo; message: MessageElement[]; raw_message: string }
type UploadType = "Image" | "Voice"

Bot.adapter.push(
  new (class OPQBotAdapter {
    id = "QQ"
    name = "OPQBot"
    path = this.name
    echo = new Map<number, PromiseWithResolvers<OPQPacket>>()
    declare version: string | undefined
    timeout = 60000
    CommandId = {
      FriendImage: 1,
      GroupImage: 2,
      FriendVoice: 26,
      GroupVoice: 29,
    }

    sendApi(id: ID, CgiCmd: string, CgiRequest?: PacketBody) {
      const ReqId = Math.round(Math.random() * 10 ** 16)
      const request = { BotUin: String(id), CgiCmd, CgiRequest, ReqId }
      const ws = (Bot[id] as OPQClient).ws
      ws.sendMsg(request)
      const cache = Promise.withResolvers<OPQPacket>()
      this.echo.set(ReqId, cache)
      const timeout = setTimeout(() => {
        cache.reject(Bot.makeError("请求超时", request, { timeout: this.timeout }))
        Bot.makeLog("error", ["请求超时", request], id)
        ws.terminate()
      }, this.timeout)

      return cache.promise
        .then(data => {
          if (data.CgiBaseResponse?.Ret !== 0)
            throw Bot.makeError(data.CgiBaseResponse?.ErrMsg, request, { error: data })
          return data
        })
        .finally(() => {
          clearTimeout(timeout)
          this.echo.delete(ReqId)
        })
    }

    makeLog(msg: unknown) {
      return Bot.String(msg).replace(/base64:\/\/.*?"/g, 'base64://..."')
    }

    async uploadFile(id: ID, type: keyof typeof this.CommandId, input: FileInput | undefined) {
      const opts: PacketBody = { CommandId: this.CommandId[type] }

      const file = await Bot.Buffer(input, {
        http: true,
        size: 10485760,
      })
      if (Buffer.isBuffer(file)) opts.Base64Buf = file.toString("base64")
      else if (file.match(/^https?:\/\//)) opts.FileUrl = file
      else opts.FilePath = file

      return (await this.sendApi(id, "PicUp.DataUp", opts)).ResponseData
    }

    async sendMsg(send: (message: PacketBody) => Promise<OPQPacket>, upload: (type: UploadType, file: FileInput | undefined) => Promise<unknown>, msg: Sendable): Promise<OPQPacket> {
      const message: PacketBody & { Content: string; Images: unknown[]; AtUinLists: { Uin: ID | undefined }[] } = {
        Content: "",
        Images: [],
        AtUinLists: [],
      }

      for (const part of Array.isArray(msg) ? msg : [msg]) {
        const i = (typeof part !== "object" ? { type: "text", text: part } : part) as MessageElement

        switch (i.type) {
          case "text":
            message.Content += i.text as string
            break
          case "image":
            message.Images.push(await upload("Image", i.file))
            break
          case "record":
            message.Voice = await upload("Voice", i.file)
            break
          case "at":
            message.AtUinLists.push({ Uin: i.qq })
            break
          case "video":
          case "file":
          case "face":
          case "reply":
          case "button":
            continue
          case "node":
            await Bot.sendForwardMsg(msg => this.sendMsg(send, upload, msg), i.data as ForwardNode[])
            continue
          case "raw":
            for (const key in i.data as PacketBody) message[key] = (i.data as PacketBody)[key]
            continue
          default:
            message.Content += Bot.String(i)
        }
      }

      return send(message)
    }

    sendFriendMsg(data: AdapterContext, msg: Sendable) {
      Bot.makeLog(
        "info",
        `发送好友消息：${this.makeLog(msg)}`,
        `${data.self_id} => ${data.user_id}`,
        true,
      )
      return this.sendMsg(
        msg =>
          this.sendApi(data.self_id, "MessageSvc.PbSendMsg", {
            ToUin: data.user_id,
            ToType: 1,
            ...msg,
          }),
        (type, file) => this.uploadFile(data.self_id, `Friend${type}`, file),
        msg,
      )
    }

    sendMemberMsg(data: AdapterContext, msg: Sendable) {
      Bot.makeLog(
        "info",
        `发送群员消息：${this.makeLog(msg)}`,
        `${data.self_id} => ${data.group_id}, ${data.user_id}`,
        true,
      )
      return this.sendMsg(
        msg =>
          this.sendApi(data.self_id, "MessageSvc.PbSendMsg", {
            ToUin: data.user_id,
            GroupCode: data.group_id,
            ToType: 3,
            ...msg,
          }),
        (type, file) => this.uploadFile(data.self_id, `Friend${type}`, file),
        msg,
      )
    }

    sendGroupMsg(data: AdapterContext, msg: Sendable) {
      Bot.makeLog(
        "info",
        `发送群消息：${this.makeLog(msg)}`,
        `${data.self_id} => ${data.group_id}`,
        true,
      )
      let ReplyTo: { MsgSeq: number; MsgTime: number; MsgUid: ID | ID[] } | undefined
      if (data.message_id && data.seq && data.time)
        ReplyTo = {
          MsgSeq: data.seq,
          MsgTime: data.time,
          MsgUid: data.message_id,
        }

      return this.sendMsg(
        msg =>
          this.sendApi(data.self_id, "MessageSvc.PbSendMsg", {
            ToUin: data.group_id,
            ToType: 2,
            ReplyTo,
            ...msg,
          }),
        (type, file) => this.uploadFile(data.self_id, `Group${type}`, file),
        msg,
      )
    }

    pickFriend(id: ID, user_id: ID) {
      const i = {
        ...(Bot[id] as Client).fl.get(user_id),
        self_id: id,
        bot: Bot[id] as Client,
        user_id: user_id,
      }
      return {
        ...i,
        sendMsg: this.sendFriendMsg.bind(this, i),
        getAvatarUrl() {
          return `https://q.qlogo.cn/g?b=qq&s=0&nk=${user_id}`
        },
      }
    }

    pickMember(id: ID, group_id: ID, user_id: ID) {
      const i = {
        ...(Bot[id] as Client).fl.get(user_id),
        self_id: id,
        bot: Bot[id] as Client,
        user_id: user_id,
        group_id: group_id,
      }
      return {
        ...this.pickFriend(id, user_id),
        ...i,
        sendMsg: this.sendMemberMsg.bind(this, i),
      }
    }

    pickGroup(id: ID, group_id: ID) {
      const i = {
        ...(Bot[id] as Client).gl.get(group_id),
        self_id: id,
        bot: Bot[id] as Client,
        group_id: group_id,
      }
      return {
        ...i,
        sendMsg: this.sendGroupMsg.bind(this, i),
        pickMember: this.pickMember.bind(this, id, group_id),
        getAvatarUrl() {
          return `https://p.qlogo.cn/gh/${group_id}/${group_id}/0`
        },
      }
    }

    makeMessage(id: ID, event: OPQMessage): OPQMessageEvent {
      const data: OPQMessageEvent = {
        event,
        bot: Bot[id],
        self_id: id,
        post_type: "message",
        message_id: event.MsgHead.MsgUid,
        seq: event.MsgHead.MsgSeq,
        time: event.MsgHead.MsgTime,
        user_id: event.MsgHead.SenderUin,
        sender: {
          user_id: event.MsgHead.SenderUin,
          nickname: event.MsgHead.SenderNick,
        },
        message: [],
        raw_message: "",
      }

      if (event.MsgBody.AtUinLists)
        for (const i of event.MsgBody.AtUinLists) {
          data.message.push({
            type: "at",
            qq: i.Uin,
            data: i,
          })
          data.raw_message += `[提及：${i.Uin}]`
        }

      if (event.MsgBody.Content) {
        data.message.push({
          type: "text",
          text: event.MsgBody.Content,
        })
        data.raw_message += event.MsgBody.Content
      }

      if (event.MsgBody.Images)
        for (const i of event.MsgBody.Images) {
          data.message.push({
            type: "image",
            url: i.Url,
            data: i,
          })
          data.raw_message += `[图片：${i.Url}]`
        }

      return data
    }

    makeFriendMessage(id: ID, packet: OPQMessage) {
      if (!packet.MsgBody) return
      const data = this.makeMessage(id, packet)
      data.message_type = "private"

      const account = Bot[id] as Client
      if (!account.fl.has(data.user_id)) account.fl.set(data.user_id, data.sender)

      Bot.makeLog(
        "info",
        `好友消息：[${data.sender.nickname}] ${data.raw_message}`,
        `${data.self_id} <= ${data.user_id}`,
        true,
      )
      Bot.em(`${data.post_type}.${data.message_type}`, data)
    }

    makeGroupMessage(id: ID, packet: OPQMessage) {
      if (!packet.MsgBody) return
      const data = this.makeMessage(id, packet)
      data.message_type = "group"
      data.sender.card = data.event.MsgHead.GroupInfo.GroupCard
      data.group_id = data.event.MsgHead.GroupInfo.GroupCode
      data.group_name = data.event.MsgHead.GroupInfo.GroupName

      const account = Bot[id] as Client
      if (!account.gl.has(data.group_id))
        account.gl.set(data.group_id, { group_id: data.group_id, group_name: data.group_name })
      let gml = account.gml.get(data.group_id)
      if (!gml) {
        gml = new Map()
        account.gml.set(data.group_id, gml)
      }
      if (!gml.has(data.user_id)) gml.set(data.user_id, data.sender)

      Bot.makeLog(
        "info",
        `群消息：[${data.group_name}, ${data.sender.nickname}] ${data.raw_message}`,
        `${data.self_id} <= ${data.group_id}, ${data.user_id}`,
        true,
      )
      Bot.em(`${data.post_type}.${data.message_type}`, data)
    }

    makeEvent(id: ID, data: OPQEvent) {
      switch (data.EventName) {
        case "ON_EVENT_FRIEND_NEW_MSG":
          this.makeFriendMessage(id, data.EventData)
          break
        case "ON_EVENT_GROUP_NEW_MSG":
          this.makeGroupMessage(id, data.EventData)
          break
        default:
          Bot.makeLog("warn", `未知事件：${logger.magenta(data.raw)}`, id)
      }
    }

    makeBot(id: ID, ws: BotSocket) {
      const account: OPQClient = {
        adapter: this,
        ws,

        uin: id,
        info: { id },
        get nickname() {
          return (this.info as ContactInfo).nickname
        },
        get avatar() {
          return `https://q.qlogo.cn/g?b=qq&s=0&nk=${this.uin}`
        },

        version: {
          id: this.id,
          name: this.name,
          version: this.version,
        },
        stat: { start_time: Date.now() / 1000 },

        pickFriend: this.pickFriend.bind(this, id),
        get pickUser() {
          return this.pickFriend
        },
        getFriendMap() {
          return this.fl
        },
        fl: new Map(),

        pickMember: this.pickMember.bind(this, id),
        pickGroup: this.pickGroup.bind(this, id),
        getGroupMap() {
          return this.gl
        },
        gl: new Map(),
        gml: new Map(),
      }

      Bot[id] = account
      Bot.makeLog("mark", `${this.name}(${this.id}) ${this.version} 已连接`, id)
      Bot.em(`connect.${id}`, { self_id: id })
    }

    message(raw: WebSocketData, ws: BotSocket) {
      let data: OPQPacket
      try {
        data = {
          ...parsePacket<OPQPacket>(raw),
          raw: Bot.String(raw),
        }
      } catch (err) {
        return Bot.makeLog("error", ["解码数据失败", raw, err])
      }

      const id = data.CurrentQQ
      if (id && data.CurrentPacket) {
        const bot = Bot[id]
        if (bot) bot.ws = ws
        else this.makeBot(id, ws)

        return this.makeEvent(id, data.CurrentPacket)
      } else if (data.ReqId) {
        const cache = this.echo.get(data.ReqId)
        if (cache) return cache.resolve(data)
      }
      Bot.makeLog("warn", `未知消息：${logger.magenta(data.raw)}`, id)
    }

    load() {
      if (!Array.isArray(Bot.wsf[this.path])) Bot.wsf[this.path] = []
      Bot.wsf[this.path]?.push((ws, ...args) =>
        ws.on("message", data => Reflect.apply(this.message, this, [data, ws, ...args])),
      )
    }
  })(),
)
