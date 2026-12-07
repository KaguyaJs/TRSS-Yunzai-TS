import type { BotSocket } from "../../lib/bot.ts"
import type { ID, ForwardNode, MessageElement, Sendable } from "../../lib/types/core.ts"
import type { Client, ContactInfo, FrameworkEvent } from "../../lib/types/events.ts"
import { parsePacket } from "../../lib/types/protocol.ts"
import type { ButtonInput, PacketBody, ProtocolEvent, WebSocketData, WireElement } from "../../lib/types/protocol.ts"

interface GSUIDClient extends Client {
  ws: BotSocket
  bot_id: ID
  bot_self_id: ID
  sendApi(msg: PacketBody): void
}
interface GSUIDPacket {
  bot_id: ID
  bot_self_id: ID
  user_id: ID
  user_pm?: number
  msg_id: ID
  user_type: string
  group_id?: ID
  sender?: ContactInfo
  content: WireElement<unknown>[]
}
interface GSUIDEvent extends FrameworkEvent { self_id: ID; bot?: GSUIDClient; raw: GSUIDPacket; message: MessageElement[]; raw_message: string; user_id: ID; sender: ContactInfo & { user_id: ID } }

Bot.adapter.push(
  new (class GSUIDCoreAdapter {
    id = "GSUIDCore"
    name = "早柚核心"
    path = this.id

    makeLog(msg: unknown) {
      return Bot.String(msg).replace(/base64:\/\/.*?"/g, 'base64://..."')
    }

    makeButton(button: ButtonInput) {
      const msg: PacketBody = {
        text: button.text,
        pressed_text: button.clicked_text,
        ...button.GSUIDCore,
      }

      if (button.input) {
        msg.data = button.input
        msg.action = 2
      } else if (button.callback) {
        msg.data = button.callback
        msg.action = 1
      } else if (button.link) {
        msg.data = button.link
        msg.action = 0
      } else return false

      if (button.permission) {
        if (button.permission === "admin") {
          msg.permission = 1
        } else {
          msg.permission = 0
          if (!Array.isArray(button.permission)) button.permission = [button.permission]
          msg.specify_user_ids = button.permission
        }
      }
      return msg
    }

    makeButtons(button_square: ButtonInput[][]) {
      const msgs = []
      for (const button_row of button_square) {
        const buttons = []
        for (const button of button_row) {
          const rendered = this.makeButton(button)
          if (rendered) buttons.push(rendered)
        }
        msgs.push(buttons)
      }
      return msgs
    }

    async makeMsg(msg: Sendable): Promise<unknown[]> {
      const msgs: unknown[] = []
      for (const part of Array.isArray(msg) ? msg : [msg]) {
        let i = (typeof part !== "object" ? { type: "text", text: part } : part) as MessageElement

        if (i.file) {
          i.file = await Bot.Buffer(i.file, {
            http: true,
            size: 10485760,
          })
          if (Buffer.isBuffer(i.file)) i.file = `base64://${i.file.toString("base64")}`
        }

        switch (i.type) {
          case "text":
            i = { type: "text", data: i.text }
            break
          case "image":
            i = { type: "image", data: i.file }
            break
          case "record":
            i = { type: "record", data: i.file }
            break
          case "video":
            i = { type: "file", data: i.file }
            break
          case "file":
            i = { type: "file", data: i.file }
            break
          case "at":
            i = { type: "at", data: i.qq }
            break
          case "reply":
            i = { type: "reply", data: i.id }
            break
          case "button":
            i = { type: "buttons", data: this.makeButtons(i.data as ButtonInput[][]) }
            break
          case "markdown":
            break
          case "node": {
            const array: unknown[] = []
            for (const { message } of i.data as ForwardNode[]) array.push(...(await this.makeMsg(message)))
            i.data = array
            break
          }
          case "raw":
            i = i.data as MessageElement
            break
          default:
            i = { type: "text", data: Bot.String(i) }
        }
        msgs.push(i)
      }
      return msgs
    }

    async sendFriendMsg(data: ProtocolEvent<GSUIDClient>, msg: Sendable) {
      const content = await this.makeMsg(msg)
      Bot.makeLog(
        "info",
        `发送好友消息：${this.makeLog(content)}`,
        `${data.self_id} => ${data.user_id}`,
        true,
      )
      data.bot.sendApi({
        bot_id: data.bot.bot_id,
        bot_self_id: data.bot.bot_self_id,
        target_type: "direct",
        target_id: data.user_id,
        content,
      })
      return { message_id: Date.now().toString(36) }
    }

    async sendGroupMsg(data: ProtocolEvent<GSUIDClient>, msg: Sendable) {
      const target = (data.group_id as string).split("-")
      const content = await this.makeMsg(msg)
      Bot.makeLog(
        "info",
        `发送群消息：${this.makeLog(content)}`,
        `${data.self_id} => ${data.group_id}`,
        true,
      )
      data.bot.sendApi({
        bot_id: data.bot.bot_id,
        bot_self_id: data.bot.bot_self_id,
        target_type: target[0],
        target_id: target[1],
        content,
      })
      return { message_id: Date.now().toString(36) }
    }

    pickFriend(id: ID, user_id: ID) {
      const bot = Bot[id] as GSUIDClient
      const i = {
        ...bot.fl.get(user_id),
        self_id: id,
        bot,
        user_id: user_id,
      }
      return {
        ...i,
        sendMsg: this.sendFriendMsg.bind(this, i),
        getAvatarUrl: () => i.avatar,
      }
    }

    pickMember(id: ID, group_id: ID, user_id: ID) {
      const bot = Bot[id] as GSUIDClient
      const i = {
        ...bot.fl.get(user_id),
        ...bot.gml.get(group_id)?.get(user_id),
        self_id: id,
        bot,
        group_id: group_id,
        user_id: user_id,
      }
      return {
        ...this.pickFriend(id, user_id),
        ...i,
      }
    }

    pickGroup(id: ID, group_id: ID) {
      const bot = Bot[id] as GSUIDClient
      const i = {
        ...bot.gl.get(group_id),
        self_id: id,
        bot,
        group_id: group_id,
      }
      return {
        ...i,
        sendMsg: this.sendGroupMsg.bind(this, i),
        pickMember: this.pickMember.bind(this, id, group_id),
      }
    }

    makeBot(data: GSUIDEvent, ws: BotSocket): asserts data is GSUIDEvent & { bot: GSUIDClient } {
      const bot: GSUIDClient = {
        adapter: this,
        ws: ws,
        get sendApi() {
          return this.ws.sendMsg
        },
        uin: data.self_id,
        bot_id: data.raw.bot_id,
        bot_self_id: data.raw.bot_self_id,
        stat: { start_time: Date.now() / 1000 },
        version: {
          id: this.id,
          name: this.name,
        },
        pickFriend: this.pickFriend.bind(this, data.self_id),
        get pickUser() {
          return this.pickFriend
        },
        pickMember: this.pickMember.bind(this, data.self_id),
        pickGroup: this.pickGroup.bind(this, data.self_id),
        fl: new Map(),
        gl: new Map(),
        gml: new Map(),
      }
      Bot[data.self_id] = bot
      data.bot = Bot[data.self_id] as GSUIDClient

      Bot.makeLog("mark", `${this.name}(${this.id}) 已连接`, data.self_id)
      Bot.em(`connect.${data.self_id}`, data)
    }

    message(packet: WebSocketData, ws: BotSocket) {
      let raw: GSUIDPacket
      try {
        raw = parsePacket<GSUIDPacket>(packet)
      } catch (err) {
        return Bot.makeLog("error", ["解码数据失败", packet, err])
      }

      const incoming: GSUIDEvent = {
        raw,
        self_id: raw.bot_self_id,
        post_type: "message",
        message_id: raw.msg_id,
        get user_id() {
          return this.sender.user_id
        },
        sender: {
          ...raw.sender,
          user_id: raw.user_id,
          user_pm: raw.user_pm,
        },
        message: [],
        raw_message: "",
      }

      if (Bot[incoming.self_id]) {
        incoming.bot = Bot[incoming.self_id] as GSUIDClient
        incoming.bot.ws = ws
      } else {
        this.makeBot(incoming, ws)
      }
      const data = incoming as GSUIDEvent & { bot: GSUIDClient }

      data.bot.fl.set(data.user_id, {
        ...data.bot.fl.get(data.user_id),
        ...data.sender,
      })

      for (const i of raw.content) {
        switch (i.type) {
          case "text":
            data.message.push({ type: "text", text: i.data as string })
            data.raw_message += i.data as string
            break
          case "image":
            data.message.push({ type: "image", url: i.data as string })
            data.raw_message += `[图片：${i.data}]`
            break
          case "file":
            data.message.push({ type: "file", url: i.data as string })
            data.raw_message += `[文件：${i.data}]`
            break
          case "at":
            data.message.push({ type: "at", qq: i.data as ID })
            data.raw_message += `[提及：${i.data}]`
            break
          case "reply":
            data.message.push({ type: "reply", id: i.data as ID })
            data.raw_message += `[回复：${i.data}]`
            break
          case "node":
            data.message.push({ type: "node", data: i.data })
            data.raw_message += `[合并转发：${Bot.String(i.data)}]`
            break
          default:
            data.message.push(i as MessageElement)
            data.raw_message += Bot.String(i)
        }
      }

      if (raw.user_type === "direct") {
        data.message_type = "private"
        Bot.makeLog(
          "info",
          `好友消息：${data.raw_message}`,
          `${data.self_id} <= ${data.user_id}`,
          true,
        )
      } else {
        data.message_type = "group"
        data.group_id = `${raw.user_type}-${raw.group_id}`

        if (!data.bot.gl.has(data.group_id))
          data.bot.gl.set(data.group_id, { group_id: data.group_id })
        let gml = data.bot.gml.get(data.group_id)
        if (!gml) {
          gml = new Map()
          data.bot.gml.set(data.group_id, gml)
        }
        gml.set(data.user_id, {
          ...gml.get(data.user_id),
          ...data.sender,
        })

        Bot.makeLog(
          "info",
          `群消息：${data.raw_message}`,
          `${data.self_id} <= ${data.group_id}, ${data.user_id}`,
          true,
        )
      }

      Bot.em(`${data.post_type}.${data.message_type}`, data)
    }

    load() {
      const handlers = (Bot.wsf[this.path] ??= [])
      if (!Array.isArray(handlers)) Bot.wsf[this.path] = []
      Bot.wsf[this.path]?.push((ws, ...args) =>
        ws.on("message", data => Reflect.apply(this.message, this, [data, ws, ...args])),
      )
    }
  })(),
)
