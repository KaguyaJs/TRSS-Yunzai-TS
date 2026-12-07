import cfg from "../../lib/config/config.ts"
import path from "node:path"
import { ulid } from "ulid"
import type { BotSocket } from "../../lib/bot.ts"
import type { BufferOptions, FileInput, ForwardNode, ID, MessageElement, MessageResult, Sendable } from "../../lib/types/core.ts"
import type { Client, ContactInfo, Friend, FrameworkEvent, Group, Member } from "../../lib/types/events.ts"
import { parsePacket } from "../../lib/types/protocol.ts"
import type { AdapterContext, ApiPayload, DeclaredFields, GroupContact, PacketBody, UserContact, WebSocketData, WireAsset, WireElement, WireReply } from "../../lib/types/protocol.ts"

type OneBotMessage = Omit<DeclaredFields<FrameworkEvent>, "message"> & { message?: WireElement[] | MessageElement[] | undefined; content?: WireElement[]; [field: string]: unknown }
type OneBotFile = MessageElement & { file_id?: ID; busid?: number; url?: string }
interface OneBotActions {
  get_msg: OneBotMessage
  get_forward_msg: { messages?: OneBotMessage[] }
  get_friend_msg_history: { messages?: OneBotMessage[] }
  get_group_msg_history: { messages?: OneBotMessage[] }
  get_friend_list: UserContact[]
  get_group_list: GroupContact[]
  get_group_member_list: UserContact[]
  get_stranger_info: UserContact
  get_group_info: GroupContact
  get_group_member_info: UserContact
  get_guild_list: { guild_id: ID; guild_name: string }[]
  get_guild_channel_list: { channel_id: ID; channel_name: string }[]
  get_guild_member_list: { members: (ContactInfo & { tiny_id: ID })[]; finished: boolean; next_token: string }
  get_guild_member_profile: ContactInfo & { avatar_url?: string }
  get_guild_meta_by_guest: ContactInfo
  get_private_file_url: { url?: string }
  get_group_file_url: { url?: string }
  get_group_todo_list: OneBotMessage[]
  get_login_info: UserContact
  get_version_info: { app_full_name?: string; app_name?: string; app_version?: string }
  get_cookies: { cookies?: string }
  get_csrf_token: { token?: ID }
  get_online_clients: { clients?: unknown[] }
}
type OneBotReply<T> = WireReply<T> & (T extends object ? Partial<T> : object)
type ApiFunction = <Key extends string>(action: Key, params?: PacketBody) => Promise<OneBotReply<ApiPayload<OneBotActions, Key>>>
type RichFriend = Friend & { getInfo(...args: boolean[]): Promise<ContactInfo> }
interface RichGroup extends Group { getInfo(...args: boolean[]): Promise<ContactInfo>; getMemberMap(): Promise<Map<ID, ContactInfo>>; pickMember(id: ID): Member & RichFriend }
type OneBotVersion = NonNullable<Client["version"]> & OneBotActions["get_version_info"]
interface OneBotClient extends Client {
  stat: OneBotStat
  pickFriend(id: ID): RichFriend
  pickMember(group_id: ID, user_id: ID): Member & RichFriend
  pickGroup(id: ID): RichGroup
  ws: BotSocket
  sendApi: ApiFunction
  info: Partial<UserContact>
  model: string
  version?: OneBotVersion
  clients?: unknown[] | undefined
  cookies: Record<string, unknown>
  bkn?: ID | undefined
  request_list: OneBotEvent[]
  getFriendMap(): Promise<Map<ID, ContactInfo>>
  getGroupMap(): Promise<Map<ID, ContactInfo>>
  getGroupMemberMap(): Promise<unknown>
  setFriendAddRequest(flag: ID | undefined, approve: boolean, remark?: string): Promise<WireReply<unknown>>
  setGroupAddRequest(flag: ID | undefined, approve: boolean, reason?: string, subType?: string): Promise<WireReply<unknown>>
}
type Context = AdapterContext<OneBotClient>
type OneBotIncoming = Omit<DeclaredFields<FrameworkEvent>, "bot" | "message"> & {
  self_id: ID
  raw: string
  bot?: OneBotClient | undefined
  echo?: string
  time: number
  message: WireElement[] | MessageElement[] | string
  notice_type: string
  sender: ContactInfo
  user_id: ID
  group_id: ID
  flag?: ID
  meta_event_type?: string
  status?: PacketBody
  file: OneBotFile
  duration: number
  end?: boolean
  status_text?: string
  operator_id: ID
  target_id: ID
  anonymous?: unknown
  clients?: unknown[] | undefined
  [field: string]: unknown
}
type OneBotEvent = OneBotIncoming & { bot: OneBotClient }
type Outbound = { type: string; data: PacketBody }
type SendCallback<T> = (data: T) => Promise<MessageResult | (MessageResult | undefined)[] | undefined>
type ApiError<T> = { error: OneBotReply<T> }
type OneBotStat = { start_time: number; stat: Record<string, number>; [field: string]: unknown }

Bot.adapter.push(
  new (class OneBotv11Adapter {
    id = "QQ"
    name = "OneBotv11"
    path = this.name
    echo = new Map<string, PromiseWithResolvers<WireReply<unknown>>>()
    timeout = 60000

    makeLog(msg: unknown) {
      return Bot.String(msg).replace(/base64:\/\/.*?(,|]|")/g, "base64://...$1")
    }

    sendApi<Key extends string>(data: Pick<Context, "self_id">, ws: BotSocket, action: Key, params: PacketBody = {}): Promise<OneBotReply<ApiPayload<OneBotActions, Key>>> {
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
          if (data.retcode !== 0 && data.retcode !== 1)
            throw Bot.makeError(data.msg || data.wording, request, { error: data })
          return data.data
            ? new Proxy(data, {
                get: (target, prop) => (target.data as Record<PropertyKey, unknown>)[prop] ?? Reflect.get(target, prop),
              })
            : data
        })
        .finally(() => {
          clearTimeout(timeout)
          this.echo.delete(echo)
        }) as Promise<OneBotReply<ApiPayload<OneBotActions, Key>>>
    }

    async makeFile(input: FileInput, opts?: BufferOptions) {
      const file = await Bot.Buffer(input, {
        http: true,
        size: 10485760,
        ...opts,
      })
      if (Buffer.isBuffer(file)) return `base64://${file.toString("base64")}`
      return file
    }

    /**
     * @param msg 消息
     * @param splitFile 是否将 file 段剥离到 files 由专用上传 API 发送
     *   send_msg 需要剥离（部分协议端不再自动路由 file 段），
     *   合并转发节点必须保留在 content 内，节点没有可用的上传 API
     */
    async makeMsg(msg: Sendable, splitFile = true): Promise<[Outbound[], ForwardNode[], WireAsset[]]> {
      const msgs: Outbound[] = []
      const forward: ForwardNode[] = []
      const files: WireAsset[] = []
      for (const part of Array.isArray(msg) ? msg : [msg]) {
        let i = part as Outbound
        if (typeof part !== "object") i = { type: "text", data: { text: part } }
        else if (!i.data) i = { type: i.type, data: { ...i, type: undefined } }

        switch (i.type) {
          case "at":
            i.data.qq = String(i.data.qq)
            break
          case "reply":
            i.data.id = String(i.data.id)
            break
          case "button":
            continue
          case "node":
            forward.push(...i.data as PacketBody & ForwardNode[])
            continue
          case "file":
            if (splitFile) {
              files.push({ file: i.data.file as FileInput, name: i.data.name as string | undefined })
              continue
            }
            break
          case "raw":
            i = i.data as Outbound & PacketBody
            break
        }

        if (i.data?.file) i.data.file = await this.makeFile(i.data.file as FileInput)

        msgs.push(i)
      }
      return [msgs, forward, files]
    }

    async sendMsg(msg: Sendable, send: (message: Outbound[]) => Promise<MessageResult>, sendForwardMsg: SendCallback<ForwardNode[]>, sendFile?: (file: FileInput, name?: string) => Promise<MessageResult>): Promise<MessageResult | undefined> {
      /** 无专用上传回调时(如频道)保持 file 段内联，行为与旧版一致，不静默丢弃 */
      const [message, forward, files] = await this.makeMsg(msg, Boolean(sendFile))
      const ret: (MessageResult | undefined)[] = []

      if (forward.length) {
        const data = await sendForwardMsg(forward)
        if (Array.isArray(data)) ret.push(...data)
        else ret.push(data)
      }

      for (const { file, name } of files) ret.push(await (sendFile as NonNullable<typeof sendFile>)(file, name))

      if (message.length) ret.push(await send(message))
      if (ret.length === 1) return ret[0]

      const message_id: (ID | ID[])[] = []
      for (const i of ret) if (i?.message_id) message_id.push(i.message_id)
      return { data: ret, message_id: message_id as ID[] }
    }

    sendFriendMsg(data: Context, msg: Sendable) {
      return this.sendMsg(
        msg,
        message => {
          Bot.makeLog(
            "info",
            `发送好友消息：${this.makeLog(message)}`,
            `${data.self_id} => ${data.user_id}`,
            true,
          )
          return data.bot.sendApi("send_msg", {
            user_id: data.user_id,
            message,
          })
        },
        msg => this.sendFriendForwardMsg(data, msg),
        (file, name) => this.sendFriendFile(data, file, name),
      )
    }

    sendGroupMsg(data: Context, msg: Sendable) {
      return this.sendMsg(
        msg,
        message => {
          Bot.makeLog(
            "info",
            `发送群消息：${this.makeLog(message)}`,
            `${data.self_id} => ${data.group_id}`,
            true,
          )
          return data.bot.sendApi("send_msg", {
            group_id: data.group_id,
            message,
          })
        },
        msg => this.sendGroupForwardMsg(data, msg),
        (file, name) => this.sendGroupFile(data, file, undefined, name),
      )
    }

    sendGuildMsg(data: Context, msg: Sendable): Promise<MessageResult | undefined> {
      return this.sendMsg(
        msg,
        message => {
          Bot.makeLog(
            "info",
            `发送频道消息：${this.makeLog(message)}`,
            `${data.self_id}] => ${data.guild_id}-${data.channel_id}`,
            true,
          )
          return data.bot.sendApi("send_guild_channel_msg", {
            guild_id: data.guild_id,
            channel_id: data.channel_id,
            message,
          })
        },
        msg => Bot.sendForwardMsg(msg => this.sendGuildMsg(data, msg), msg),
      )
    }

    async recallMsg(data: Context, message_id: ID | ID[]) {
      Bot.makeLog("info", `撤回消息：${message_id}`, data.self_id)
      if (!Array.isArray(message_id)) message_id = [message_id]
      const msgs = []
      for (const i of message_id)
        msgs.push(await data.bot.sendApi("delete_msg", { message_id: i }).catch(i => i))
      return msgs
    }

    parseMsg(msg: unknown): MessageElement[] {
      const array: MessageElement[] = []
      for (const i of Array.isArray(msg) ? msg : [msg])
        if (typeof i === "object") {
          const element = i as WireElement
          array.push({ ...element.data, type: element.type })
        }
        else array.push({ type: "text", text: String(i) })
      return array
    }

    async getMsg(data: Context, message_id: ID | ID[] | undefined) {
      const msg = (await data.bot.sendApi("get_msg", { message_id })).data
      if (msg?.message) msg.message = this.parseMsg(msg.message)
      return msg as FrameworkEvent
    }

    async getFriendMsgHistory(data: Context, message_seq?: ID, count?: number, reverseOrder = true) {
      const msgs = (
        await data.bot.sendApi("get_friend_msg_history", {
          user_id: data.user_id,
          message_seq,
          count,
          reverseOrder,
        })
      ).data?.messages

      for (const i of Array.isArray(msgs) ? msgs : [msgs])
        if (i?.message) i.message = this.parseMsg(i.message)
      return msgs
    }

    async getGroupMsgHistory(data: Context, message_seq?: ID, count?: number, reverseOrder = true) {
      const msgs = (
        await data.bot.sendApi("get_group_msg_history", {
          group_id: data.group_id,
          message_seq,
          count,
          reverseOrder,
        })
      ).data?.messages

      for (const i of Array.isArray(msgs) ? msgs : [msgs])
        if (i?.message) i.message = this.parseMsg(i.message)
      return msgs
    }

    async getForwardMsg(data: Context, message_id: ID | ID[]) {
      const msgs = (
        await data.bot.sendApi("get_forward_msg", {
          message_id,
        })
      ).data?.messages

      for (const i of Array.isArray(msgs) ? msgs : [msgs])
        if (i?.message) i.message = this.parseMsg(i.message || i.content)
      return msgs
    }

    async makeForwardMsg(msg: ForwardNode[]): Promise<Outbound[]> {
      const msgs: Outbound[] = []
      for (const i of msg) {
        /** 转发节点内保留 file 段，剥离会导致整段文件丢失，只含文件的节点还会整条消失 */
        const [content, forward] = await this.makeMsg(i.message, false)
        if (forward.length) msgs.push(...(await this.makeForwardMsg(forward)))
        if (content.length)
          msgs.push({
            type: "node",
            data: {
              name: i.nickname || "匿名消息",
              uin: String(Number(i.user_id) || 80000000),
              content,
              time: i.time,
            },
          })
      }
      return msgs
    }

    async sendFriendForwardMsg(data: Context, msg: ForwardNode[]) {
      Bot.makeLog(
        "info",
        `发送好友转发消息：${this.makeLog(msg)}`,
        `${data.self_id} => ${data.user_id}`,
        true,
      )
      return data.bot.sendApi("send_private_forward_msg", {
        user_id: data.user_id,
        messages: await this.makeForwardMsg(msg),
      })
    }

    async sendGroupForwardMsg(data: Context, msg: ForwardNode[]) {
      Bot.makeLog(
        "info",
        `发送群转发消息：${this.makeLog(msg)}`,
        `${data.self_id} => ${data.group_id}`,
        true,
      )
      return data.bot.sendApi("send_group_forward_msg", {
        group_id: data.group_id,
        messages: await this.makeForwardMsg(msg),
      })
    }

    async getFriendArray(data: Context) {
      return (await data.bot.sendApi("get_friend_list")).data || []
    }

    async getFriendList(data: Context) {
      const array = []
      for (const { user_id } of await this.getFriendArray(data)) array.push(user_id)
      return array
    }

    async getFriendMap(data: Context) {
      const map = new Map<ID, ContactInfo>()
      for (const i of await this.getFriendArray(data)) map.set(i.user_id, i)
      data.bot.fl = map
      return map
    }

    async getFriendInfo(data: Context, no_cache?: boolean, add?: boolean) {
      const info = (
        await data.bot.sendApi("get_stranger_info", {
          user_id: data.user_id,
          no_cache,
        })
      ).data
      if (add || data.bot.fl.has(data.user_id as ID)) data.bot.fl.set(data.user_id as ID, info)
      return info
    }

    async getGroupArray(data: Context) {
      const array = (await data.bot.sendApi("get_group_list")).data
      try {
        for (const guild of await this.getGuildArray(data))
          for (const channel of await this.getGuildChannelArray({
            ...data,
            guild_id: guild.guild_id,
          }))
            array.push({
              guild,
              channel,
              group_id: `${guild.guild_id}-${channel.channel_id}`,
              group_name: `${guild.guild_name}-${channel.channel_name}`,
            })
      } catch (err) {
        //Bot.makeLog("error", ["获取频道列表错误", err])
      }
      return array
    }

    async getGroupList(data: Context) {
      const array = []
      for (const { group_id } of await this.getGroupArray(data)) array.push(group_id)
      return array
    }

    async getGroupMap(data: Context) {
      const map = new Map<ID, ContactInfo>()
      for (const i of await this.getGroupArray(data)) map.set(i.group_id, i)
      data.bot.gl = map
      return map
    }

    async getGroupInfo(data: Context, no_cache?: boolean, add?: boolean) {
      const info = (
        await data.bot.sendApi("get_group_info", {
          group_id: data.group_id,
          no_cache,
        })
      ).data
      if (add || data.bot.gl.has(data.group_id as ID)) data.bot.gl.set(data.group_id as ID, info)
      return info
    }

    async getMemberArray(data: Context) {
      return (
        (
          await data.bot.sendApi("get_group_member_list", {
            group_id: data.group_id,
          })
        ).data || []
      )
    }

    async getMemberList(data: Context) {
      const array = []
      for (const { user_id } of await this.getMemberArray(data)) array.push(user_id)
      return array
    }

    async getMemberMap(data: Context) {
      const map = new Map<ID, ContactInfo>()
      for (const i of await this.getMemberArray(data)) map.set(i.user_id, i)
      data.bot.gml.set(data.group_id as ID, map)
      return map
    }

    async getGroupMemberMap(data: Context) {
      if (!cfg.bot.cache_group_member) return this.getGroupMap(data)
      for (const [group_id, group] of await this.getGroupMap(data)) {
        if (group.guild) continue
        await this.getMemberMap({ ...data, group_id })
      }
    }

    async getMemberInfo(data: Context, no_cache?: boolean, add?: boolean) {
      const info = (
        await data.bot.sendApi("get_group_member_info", {
          group_id: data.group_id,
          user_id: data.user_id,
          no_cache,
        })
      ).data
      let gml = data.bot.gml.get(data.group_id as ID)
      if (!gml) {
        gml = new Map()
        if (add || data.bot.gl.has(data.group_id as ID)) data.bot.gml.set(data.group_id as ID, gml)
      }
      if (add || gml.has(data.user_id as ID)) gml.set(data.user_id as ID, info)
      return info
    }

    async getGuildArray(data: Context) {
      return (await data.bot.sendApi("get_guild_list")).data || []
    }

    getGuildInfo(data: Context) {
      return data.bot.sendApi("get_guild_meta_by_guest", {
        guild_id: data.guild_id,
      })
    }

    async getGuildChannelArray(data: Context) {
      return (
        (
          await data.bot.sendApi("get_guild_channel_list", {
            guild_id: data.guild_id,
          })
        ).data || []
      )
    }

    /** 获取频道 ID 列表，复用频道列表接口 */
    async getGuildChannelList(data: Context) {
      const array = []
      for (const { channel_id } of await this.getGuildChannelArray(data)) array.push(channel_id)
      return array
    }

    async getGuildChannelMap(data: Context) {
      const map = new Map<ID, OneBotActions["get_guild_channel_list"][number]>()
      for (const i of await this.getGuildChannelArray(data)) map.set(i.channel_id, i)
      return map
    }

    async getGuildMemberArray(data: Context) {
      const array = []
      let next_token = ""
      while (true) {
        const list = (
          await data.bot.sendApi("get_guild_member_list", {
            guild_id: data.guild_id,
            next_token,
          })
        ).data
        if (!list) break

        for (const i of list.members)
          array.push({
            ...i,
            user_id: i.tiny_id,
          })
        if (list.finished) break
        next_token = list.next_token
      }
      return array
    }

    async getGuildMemberList(data: Context) {
      const array = []
      for (const { user_id } of await this.getGuildMemberArray(data)) array.push(user_id)
      return array
    }

    async getGuildMemberMap(data: Context) {
      const map = new Map<ID, ContactInfo>()
      for (const i of await this.getGuildMemberArray(data)) map.set(i.user_id, i)
      data.bot.gml.set(data.group_id as ID, map)
      return map
    }

    getGuildMemberInfo(data: Context) {
      return data.bot.sendApi("get_guild_member_profile", {
        guild_id: data.guild_id,
        user_id: data.user_id,
      })
    }

    setProfile(data: Context, profile: PacketBody) {
      Bot.makeLog("info", `设置资料：${Bot.String(profile)}`, data.self_id)
      return data.bot.sendApi("set_qq_profile", profile)
    }

    async setAvatar(data: Context, file: FileInput) {
      Bot.makeLog("info", `设置头像：${file}`, data.self_id)
      return data.bot.sendApi("set_qq_avatar", {
        file: await this.makeFile(file),
      })
    }

    sendLike(data: Context, times?: number) {
      Bot.makeLog("info", `点赞：${times}次`, `${data.self_id} => ${data.user_id}`, true)
      return data.bot.sendApi("send_like", {
        user_id: data.user_id,
        times,
      })
    }

    setGroupName(data: Context, group_name: string) {
      Bot.makeLog("info", `设置群名：${group_name}`, `${data.self_id} => ${data.group_id}`, true)
      return data.bot.sendApi("set_group_name", {
        group_id: data.group_id,
        group_name,
      })
    }

    async setGroupAvatar(data: Context, file: FileInput) {
      Bot.makeLog("info", `设置群头像：${file}`, `${data.self_id} => ${data.group_id}`, true)
      return data.bot.sendApi("set_group_portrait", {
        group_id: data.group_id,
        file: await this.makeFile(file),
      })
    }

    setGroupAdmin(data: Context, user_id: ID, enable?: boolean) {
      Bot.makeLog(
        "info",
        `${enable ? "设置" : "取消"}群管理员：${user_id}`,
        `${data.self_id} => ${data.group_id}`,
        true,
      )
      return data.bot.sendApi("set_group_admin", {
        group_id: data.group_id,
        user_id,
        enable,
      })
    }

    setGroupCard(data: Context, user_id: ID, card: string) {
      Bot.makeLog(
        "info",
        `设置群名片：${card}`,
        `${data.self_id} => ${data.group_id}, ${user_id}`,
        true,
      )
      return data.bot.sendApi("set_group_card", {
        group_id: data.group_id,
        user_id,
        card,
      })
    }

    setGroupTitle(data: Context, user_id: ID, special_title: string, duration?: number) {
      Bot.makeLog(
        "info",
        `设置群头衔：${special_title} ${duration}`,
        `${data.self_id} => ${data.group_id}, ${user_id}`,
        true,
      )
      return data.bot.sendApi("set_group_special_title", {
        group_id: data.group_id,
        user_id,
        special_title,
        duration,
      })
    }

    sendGroupSign(data: Context) {
      Bot.makeLog("info", "群打卡", `${data.self_id} => ${data.group_id}`, true)
      return data.bot.sendApi("send_group_sign", {
        group_id: data.group_id,
      })
    }

    setGroupBan(data: Context, user_id: ID, duration?: number) {
      Bot.makeLog(
        "info",
        `禁言群成员：${duration}秒`,
        `${data.self_id} => ${data.group_id}, ${user_id}`,
        true,
      )
      return data.bot.sendApi("set_group_ban", {
        group_id: data.group_id,
        user_id,
        duration,
      })
    }

    setGroupWholeKick(data: Context, enable?: boolean) {
      Bot.makeLog(
        "info",
        `${enable ? "开启" : "关闭"}全员禁言`,
        `${data.self_id} => ${data.group_id}`,
        true,
      )
      return data.bot.sendApi("set_group_whole_ban", {
        group_id: data.group_id,
        enable,
      })
    }

    setGroupKick(data: Context, user_id: ID, reject_add_request?: boolean) {
      Bot.makeLog(
        "info",
        `踢出群成员${reject_add_request ? "拒绝再次加群" : ""}`,
        `${data.self_id} => ${data.group_id}, ${user_id}`,
        true,
      )
      return data.bot.sendApi("set_group_kick", {
        group_id: data.group_id,
        user_id,
        reject_add_request,
      })
    }

    setGroupLeave(data: Context, is_dismiss?: boolean) {
      Bot.makeLog("info", is_dismiss ? "解散" : "退群", `${data.self_id} => ${data.group_id}`, true)
      return data.bot.sendApi("set_group_leave", {
        group_id: data.group_id,
        is_dismiss,
      })
    }

    async sendGroupNotice(data: Context, content: string, opts: PacketBody & { image?: FileInput } = {}) {
      Bot.makeLog(
        "info",
        [`发送群公告：${content}`, opts],
        `${data.self_id} => ${data.group_id}`,
        true,
      )
      if (opts.image) opts.image = await this.makeFile(opts.image)
      return data.bot.sendApi("_send_group_notice", {
        group_id: data.group_id,
        content,
        ...opts,
      })
    }

    getGroupNotice(data: Context) {
      Bot.makeLog("info", "获取群公告", `${data.self_id} => ${data.group_id}`, true)
      return data.bot.sendApi("_get_group_notice", {
        group_id: data.group_id,
      })
    }

    downloadFile(data: Context, url: string, thread_count?: number, headers?: string[] | string) {
      return data.bot.sendApi("download_file", {
        url,
        thread_count,
        headers,
      })
    }

    async sendFriendFile(data: Context, file: FileInput, name = path.basename(file as string)) {
      Bot.makeLog(
        "info",
        `发送好友文件：${name}(${file})`,
        `${data.self_id} => ${data.user_id}`,
        true,
      )
      return data.bot.sendApi("upload_private_file", {
        user_id: data.user_id,
        file: (await this.makeFile(file, { file: true })).replace("file://", ""),
        name,
      })
    }

    async getPrivateFileUrl(data: Context, file_id: ID) {
      return (
        await data.bot.sendApi("get_private_file_url", {
          user_id: data.user_id,
          file_id,
        })
      ).url
    }

    async sendGroupFile(data: Context, file: FileInput, folder?: ID, name = path.basename(file as string)) {
      Bot.makeLog(
        "info",
        `发送群文件：${folder || ""}/${name}(${file})`,
        `${data.self_id} => ${data.group_id}`,
        true,
      )
      return data.bot.sendApi("upload_group_file", {
        group_id: data.group_id,
        folder,
        file: (await this.makeFile(file, { file: true })).replace("file://", ""),
        name,
      })
    }

    deleteGroupFile(data: Context, file_id: ID, busid?: number) {
      Bot.makeLog(
        "info",
        `删除群文件：${file_id}(${busid})`,
        `${data.self_id} => ${data.group_id}`,
        true,
      )
      return data.bot.sendApi("delete_group_file", {
        group_id: data.group_id,
        file_id,
        busid,
      })
    }

    createGroupFileFolder(data: Context, name: string) {
      Bot.makeLog("info", `创建群文件夹：${name}`, `${data.self_id} => ${data.group_id}`, true)
      return data.bot.sendApi("create_group_file_folder", {
        group_id: data.group_id,
        name,
      })
    }

    getGroupFileSystemInfo(data: Context) {
      return data.bot.sendApi("get_group_file_system_info", {
        group_id: data.group_id,
      })
    }

    getGroupFiles(data: Context, folder_id?: ID) {
      if (folder_id)
        return data.bot.sendApi("get_group_files_by_folder", {
          group_id: data.group_id,
          folder_id,
        })
      return data.bot.sendApi("get_group_root_files", {
        group_id: data.group_id,
      })
    }

    getGroupFileUrl(data: Context, file_id: ID, busid?: number) {
      return data.bot.sendApi("get_group_file_url", {
        group_id: data.group_id,
        file_id,
        busid,
      })
    }

    getGroupFs(data: Context) {
      return {
        upload: this.sendGroupFile.bind(this, data),
        rm: this.deleteGroupFile.bind(this, data),
        mkdir: this.createGroupFileFolder.bind(this, data),
        df: this.getGroupFileSystemInfo.bind(this, data),
        ls: this.getGroupFiles.bind(this, data),
        download: this.getGroupFileUrl.bind(this, data),
      }
    }

    deleteFriend(data: Context) {
      Bot.makeLog("info", "删除好友", `${data.self_id} => ${data.user_id}`, true)
      return data.bot
        .sendApi("delete_friend", { user_id: data.user_id })
        .finally(this.getFriendMap.bind(this, data))
    }

    setFriendAddRequest(data: Context, flag: ID | undefined, approve: boolean, remark?: string) {
      return data.bot.sendApi("set_friend_add_request", {
        flag,
        approve,
        remark,
      })
    }

    setGroupAddRequest(data: Context, flag: ID | undefined, approve: boolean, reason?: string, sub_type = "add") {
      return data.bot.sendApi("set_group_add_request", {
        flag,
        sub_type,
        approve,
        reason,
      })
    }

    getGroupHonorInfo(data: Context) {
      return data.bot.sendApi("get_group_honor_info", { group_id: data.group_id })
    }

    getEssenceMsg(data: Context) {
      return data.bot.sendApi("get_essence_msg_list", { group_id: data.group_id })
    }

    setEssenceMsg(data: Context, message_id: ID) {
      return data.bot.sendApi("set_essence_msg", { message_id })
    }

    deleteEssenceMsg(data: Context, message_id: ID) {
      return data.bot.sendApi("delete_essence_msg", { message_id })
    }

    async getGroupTodoList(data: Context) {
      Bot.makeLog("info", "获取群待办列表", `${data.self_id} => ${data.group_id}`, true)
      const list =
        (await data.bot.sendApi("get_group_todo_list", { group_id: data.group_id })).data || []
      for (const i of list) if (i?.message) i.message = this.parseMsg(i.message)
      return list
    }

    setGroupTodo(data: Context, message_id: ID) {
      Bot.makeLog("info", `设置群待办：${message_id}`, `${data.self_id} => ${data.group_id}`, true)
      return data.bot.sendApi("set_group_todo", {
        group_id: data.group_id,
        message_id,
      })
    }

    completeGroupTodo(data: Context, message_id: ID) {
      Bot.makeLog("info", `完成群待办：${message_id}`, `${data.self_id} => ${data.group_id}`, true)
      return data.bot.sendApi("complete_group_todo", {
        group_id: data.group_id,
        message_id,
      })
    }

    cancelGroupTodo(data: Context, message_id: ID) {
      Bot.makeLog("info", `取消群待办：${message_id}`, `${data.self_id} => ${data.group_id}`, true)
      return data.bot.sendApi("cancel_group_todo", {
        group_id: data.group_id,
        message_id,
      })
    }

    pickFriend(data: Context, user_id: ID) {
      const i: Context & ContactInfo = {
        ...data.bot.fl.get(user_id),
        ...data,
        user_id,
      }
      return {
        ...i,
        sendMsg: this.sendFriendMsg.bind(this, i),
        getMsg: this.getMsg.bind(this, i),
        recallMsg: this.recallMsg.bind(this, i),
        getForwardMsg: this.getForwardMsg.bind(this, i),
        sendForwardMsg: this.sendFriendForwardMsg.bind(this, i),
        sendFile: this.sendFriendFile.bind(this, i),
        getInfo: this.getFriendInfo.bind(this, i),
        getAvatarUrl() {
          return this.avatar || `https://q.qlogo.cn/g?b=qq&s=0&nk=${user_id}`
        },
        getChatHistory: this.getFriendMsgHistory.bind(this, i),
        thumbUp: this.sendLike.bind(this, i),
        delete: this.deleteFriend.bind(this, i),
        getFileUrl: this.getPrivateFileUrl.bind(this, i),
      }
    }

    pickMember(data: Context, group_id: ID, user_id: ID): Member & RichFriend {
      if (typeof group_id === "string" && group_id.match("-")) {
        const guild_id = group_id.split("-")
        const i = {
          ...data,
          group_id,
          guild_id: guild_id[0],
          channel_id: guild_id[1],
          user_id,
        }
        return {
          ...this.pickGroup(i, group_id),
          ...i,
          getInfo: this.getGuildMemberInfo.bind(this, i),
          getAvatarUrl: async () => (await this.getGuildMemberInfo(i)).avatar_url,
        }
      }

      const i: Context & ContactInfo = {
        ...data.bot.gml.get(group_id)?.get(user_id),
        ...data,
        group_id,
        user_id,
      }
      return {
        ...this.pickFriend(i, user_id),
        ...i,
        getInfo: this.getMemberInfo.bind(this, i),
        getAvatarUrl() {
          return this.avatar || `https://q.qlogo.cn/g?b=qq&s=0&nk=${user_id}`
        },
        poke: this.sendGroupMsg.bind(this, i, { type: "poke", qq: user_id }),
        mute: this.setGroupBan.bind(this, i, user_id),
        kick: this.setGroupKick.bind(this, i, user_id),
        get is_friend() {
          return data.bot.fl.has(user_id)
        },
        get is_owner() {
          return this.role === "owner"
        },
        get is_admin() {
          return this.role === "admin" || this.is_owner
        },
      }
    }

    pickGroup(data: Context, group_id: ID): RichGroup {
      if (typeof group_id === "string" && group_id.match("-")) {
        const guild_id = group_id.split("-")
        const i = {
          ...data.bot.gl.get(group_id),
          ...data,
          group_id,
          guild_id: guild_id[0],
          channel_id: guild_id[1],
        }
        return {
          ...i,
          sendMsg: this.sendGuildMsg.bind(this, i),
          getMsg: this.getMsg.bind(this, i),
          recallMsg: this.recallMsg.bind(this, i),
          getForwardMsg: this.getForwardMsg.bind(this, i),
          getInfo: this.getGuildInfo.bind(this, i),
          getChannelArray: this.getGuildChannelArray.bind(this, i),
          getChannelList: this.getGuildChannelList.bind(this, i),
          getChannelMap: this.getGuildChannelMap.bind(this, i),
          getMemberArray: this.getGuildMemberArray.bind(this, i),
          getMemberList: this.getGuildMemberList.bind(this, i),
          getMemberMap: this.getGuildMemberMap.bind(this, i),
          pickMember: this.pickMember.bind(this, i, group_id),
        }
      }

      const i: Context & ContactInfo = {
        ...data.bot.gl.get(group_id),
        ...data,
        group_id,
      }
      return {
        ...i,
        sendMsg: this.sendGroupMsg.bind(this, i),
        getMsg: this.getMsg.bind(this, i),
        recallMsg: this.recallMsg.bind(this, i),
        getForwardMsg: this.getForwardMsg.bind(this, i),
        sendForwardMsg: this.sendGroupForwardMsg.bind(this, i),
        sendFile: (file: FileInput, name?: string) => this.sendGroupFile(i, file, undefined, name),
        getInfo: this.getGroupInfo.bind(this, i),
        getAvatarUrl() {
          return this.avatar || `https://p.qlogo.cn/gh/${group_id}/${group_id}/0`
        },
        getChatHistory: this.getGroupMsgHistory.bind(this, i),
        getHonorInfo: this.getGroupHonorInfo.bind(this, i),
        getEssence: this.getEssenceMsg.bind(this, i),
        getTodoList: this.getGroupTodoList.bind(this, i),
        setTodo: this.setGroupTodo.bind(this, i),
        completeTodo: this.completeGroupTodo.bind(this, i),
        cancelTodo: this.cancelGroupTodo.bind(this, i),
        getMemberArray: this.getMemberArray.bind(this, i),
        getMemberList: this.getMemberList.bind(this, i),
        getMemberMap: this.getMemberMap.bind(this, i),
        pickMember: this.pickMember.bind(this, i, group_id),
        pokeMember: (qq: ID) => this.sendGroupMsg(i, { type: "poke", qq }),
        setName: this.setGroupName.bind(this, i),
        setAvatar: this.setGroupAvatar.bind(this, i),
        setAdmin: this.setGroupAdmin.bind(this, i),
        setCard: this.setGroupCard.bind(this, i),
        setTitle: this.setGroupTitle.bind(this, i),
        sign: this.sendGroupSign.bind(this, i),
        muteMember: this.setGroupBan.bind(this, i),
        muteAll: this.setGroupWholeKick.bind(this, i),
        kickMember: this.setGroupKick.bind(this, i),
        quit: this.setGroupLeave.bind(this, i),
        get announce() {
          return this.sendNotice
        },
        sendNotice: this.sendGroupNotice.bind(this, i),
        getNotice: this.getGroupNotice.bind(this, i),
        fs: this.getGroupFs(i),
        get is_owner() {
          return data.bot.gml.get(group_id)?.get(data.self_id)?.role === "owner"
        },
        get is_admin() {
          return data.bot.gml.get(group_id)?.get(data.self_id)?.role === "admin" || this.is_owner
        },
      }
    }

    async connect(data: OneBotEvent, ws: BotSocket) {
      const account: OneBotClient = {
        adapter: this,
        ws: ws,
        sendApi: this.sendApi.bind(this, data, ws) as ApiFunction,
        stat: {
          start_time: data.time,
          stat: {},
          get lost_pkt_cnt() {
            return (this as OneBotStat).stat.packet_lost
          },
          get lost_times() {
            return (this as OneBotStat).stat.lost_times
          },
          get recv_msg_cnt() {
            return (this as OneBotStat).stat.message_received
          },
          get recv_pkt_cnt() {
            return (this as OneBotStat).stat.packet_received
          },
          get sent_msg_cnt() {
            return (this as OneBotStat).stat.message_sent
          },
          get sent_pkt_cnt() {
            return (this as OneBotStat).stat.packet_sent
          },
        },
        model: "TRSS Yunzai ",

        info: {},
        get uin() {
          return this.info.user_id
        },
        get nickname() {
          return this.info.nickname
        },
        get avatar() {
          return `https://q.qlogo.cn/g?b=qq&s=0&nk=${this.uin}`
        },

        setProfile: this.setProfile.bind(this, data),
        setNickname: (nickname: string) => this.setProfile(data, { nickname }),
        setAvatar: this.setAvatar.bind(this, data),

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

        request_list: [],
        getSystemMsg() {
          return this.request_list
        },
        setFriendAddRequest: this.setFriendAddRequest.bind(this, data),
        setGroupAddRequest: this.setGroupAddRequest.bind(this, data),

        setEssenceMessage: this.setEssenceMsg.bind(this, data),
        removeEssenceMessage: this.deleteEssenceMsg.bind(this, data),

        cookies: {},
        getCookies(domain: string) {
          return this.cookies[domain]
        },
        getCsrfToken() {
          return this.bkn
        },
      }
      Bot[data.self_id] = account
      data.bot = Bot[data.self_id] as OneBotClient

      if (!Bot.uin.includes(data.self_id)) Bot.uin.push(data.self_id)

      data.bot
        .sendApi("_set_model_show", {
          model: data.bot.model,
          model_show: data.bot.model,
        })
        .catch(() => {})

      data.bot.info = (await data.bot.sendApi("get_login_info").catch((i: ApiError<OneBotActions["get_login_info"]>) => i.error)).data
      data.bot.guild_info = (
        await data.bot.sendApi("get_guild_service_profile").catch((i: ApiError<unknown>) => i.error)
      ).data
      data.bot.clients = (await data.bot.sendApi("get_online_clients").catch((i: ApiError<OneBotActions["get_online_clients"]>) => i.error)).clients
      data.bot.version = {
        ...(await data.bot.sendApi("get_version_info").catch((i: ApiError<OneBotActions["get_version_info"]>) => i.error)).data,
        id: this.id,
        name: this.name,
        get version() {
          return this.app_full_name || `${this.app_name} v${this.app_version}`
        },
      }

      if (
        (data.bot.cookies["qun.qq.com"] = (
          await data.bot.sendApi("get_cookies", { domain: "qun.qq.com" }).catch((i: ApiError<OneBotActions["get_cookies"]>) => i.error)
        ).cookies)
      )
        for (const i of [
          "aq",
          "connect",
          "docs",
          "game",
          "gamecenter",
          "haoma",
          "id",
          "kg",
          "mail",
          "mma",
          "office",
          "openmobile",
          "qqweb",
          "qzone",
          "ti",
          "v",
          "vip",
          "y",
        ]) {
          const domain = `${i}.qq.com`
          data.bot.cookies[domain] = await data.bot
            .sendApi("get_cookies", { domain })
            .then(i => i.cookies)
            .catch(i => i.error)
        }
      data.bot.bkn = (await data.bot.sendApi("get_csrf_token").catch((i: ApiError<OneBotActions["get_csrf_token"]>) => i.error)).token

      data.bot.getFriendMap()
      data.bot.getGroupMemberMap()

      Bot.makeLog(
        "mark",
        `${this.name}(${this.id}) ${data.bot.version.version} 已连接`,
        data.self_id,
      )
      Bot.em(`connect.${data.self_id}`, data as FrameworkEvent)
    }

    makeMessage(data: OneBotEvent) {
      data.message = this.parseMsg(data.message)
      switch (data.message_type) {
        case "private": {
          const name =
            data.sender.card || data.sender.nickname || data.bot.fl.get(data.user_id)?.nickname
          Bot.makeLog(
            "info",
            `好友消息：${name ? `[${name}] ` : ""}${data.raw_message}`,
            `${data.self_id} <= ${data.user_id}`,
            true,
          )
          break
        }
        case "group": {
          const group_name = data.group_name || data.bot.gl.get(data.group_id)?.group_name
          let user_name = data.sender.card || data.sender.nickname
          if (!user_name) {
            const user =
              data.bot.gml.get(data.group_id)?.get(data.user_id) || data.bot.fl.get(data.user_id)
            if (user) user_name = user?.card || user?.nickname
          }
          Bot.makeLog(
            "info",
            `群消息：${user_name ? `[${group_name ? `${group_name}, ` : ""}${user_name}] ` : ""}${data.raw_message}`,
            `${data.self_id} <= ${data.group_id}, ${data.user_id}`,
            true,
          )
          break
        }
        case "guild":
          data.message_type = "group"
          data.group_id = `${data.guild_id}-${data.channel_id}`
          Bot.makeLog(
            "info",
            `频道消息：[${data.sender.nickname}] ${Bot.String(data.message)}`,
            `${data.self_id} <= ${data.group_id}, ${data.user_id}`,
            true,
          )
          Object.defineProperty(data, "friend", {
            get() {
              return this.member || {}
            },
          })
          break
        default:
          Bot.makeLog("warn", `未知消息：${logger.magenta(data.raw)}`, data.self_id)
      }

      Bot.em(`${data.post_type}.${data.message_type}.${data.sub_type}`, data as FrameworkEvent)
    }

    async makeNotice(data: OneBotEvent) {
      switch (data.notice_type) {
        case "friend_recall":
          Bot.makeLog(
            "info",
            `好友消息撤回：${data.message_id}`,
            `${data.self_id} <= ${data.user_id}`,
            true,
          )
          break
        case "group_recall":
          Bot.makeLog(
            "info",
            `群消息撤回：${data.operator_id} => ${data.user_id} ${data.message_id}`,
            `${data.self_id} <= ${data.group_id}`,
            true,
          )
          break
        case "group_increase": {
          Bot.makeLog(
            "info",
            `群成员增加：${data.operator_id} => ${data.user_id} ${data.sub_type}`,
            `${data.self_id} <= ${data.group_id}`,
            true,
          )
          const group = data.bot.pickGroup(data.group_id)
          group.getInfo(true, true)
          if (data.user_id === data.self_id && cfg.bot.cache_group_member) group.getMemberMap()
          else group.pickMember(data.user_id).getInfo(true, true)
          break
        }
        case "group_decrease": {
          Bot.makeLog(
            "info",
            `群成员减少：${data.operator_id} => ${data.user_id} ${data.sub_type}`,
            `${data.self_id} <= ${data.group_id}`,
            true,
          )
          if (data.user_id === data.self_id) {
            data.bot.gl.delete(data.group_id)
            data.bot.gml.delete(data.group_id)
          } else {
            data.bot.pickGroup(data.group_id).getInfo(true, true)
            data.bot.gml.get(data.group_id)?.delete(data.user_id)
          }
          break
        }
        case "group_admin":
          Bot.makeLog(
            "info",
            `群管理员变动：${data.sub_type}`,
            `${data.self_id} <= ${data.group_id}, ${data.user_id}`,
            true,
          )
          data.set = data.sub_type === "set"
          data.bot.pickMember(data.group_id, data.user_id).getInfo(true, true)
          break
        case "group_upload":
          Bot.makeLog(
            "info",
            `群文件上传：${Bot.String(data.file)}`,
            `${data.self_id} <= ${data.group_id}, ${data.user_id}`,
            true,
          )
          Bot.em("message.group.normal", {
            ...data,
            post_type: "message",
            message_type: "group",
            sub_type: "normal",
            message: [{ ...data.file, type: "file" }],
            raw_message: `[文件：${data.file.name}]`,
          })
          break
        case "group_ban":
          Bot.makeLog(
            "info",
            `群禁言：${data.operator_id} => ${data.user_id} ${data.sub_type} ${data.duration}秒`,
            `${data.self_id} <= ${data.group_id}`,
            true,
          )
          if (data.user_id !== 0)
            data.bot.pickMember(data.group_id, data.user_id).getInfo(true, true)
          break
        case "group_msg_emoji_like":
          Bot.makeLog(
            "info",
            [`群消息回应：${data.message_id}`, data.likes],
            `${data.self_id} <= ${data.group_id}, ${data.user_id}`,
            true,
          )
          break
        case "friend_add":
          Bot.makeLog("info", "好友添加", `${data.self_id} <= ${data.user_id}`, true)
          data.bot.pickFriend(data.user_id).getInfo(true, true)
          break
        case "notify":
          if (data.group_id) data.notice_type = "group"
          else data.notice_type = "friend"
          data.user_id ??= data.operator_id || data.target_id
          switch (data.sub_type) {
            case "poke":
              data.operator_id = data.user_id
              if (data.group_id)
                Bot.makeLog(
                  "info",
                  `群戳一戳：${data.operator_id} => ${data.target_id}`,
                  `${data.self_id} <= ${data.group_id}`,
                  true,
                )
              else
                Bot.makeLog(
                  "info",
                  `好友戳一戳：${data.operator_id} => ${data.target_id}`,
                  data.self_id,
                )
              break
            case "poke_recall":
              data.operator_id = data.user_id
              if (data.group_id)
                Bot.makeLog(
                  "info",
                  `群戳一戳撤回：${data.operator_id} => ${data.target_id}`,
                  `${data.self_id} <= ${data.group_id}`,
                  true,
                )
              else
                Bot.makeLog(
                  "info",
                  `好友戳一戳撤回：${data.operator_id} => ${data.target_id}`,
                  data.self_id,
                )
              break
            case "honor":
              Bot.makeLog(
                "info",
                `群荣誉：${data.honor_type}`,
                `${data.self_id} <= ${data.group_id}, ${data.user_id}`,
                true,
              )
              data.bot.pickMember(data.group_id, data.user_id).getInfo(true, true)
              break
            case "title":
              Bot.makeLog(
                "info",
                `群头衔：${data.title}`,
                `${data.self_id} <= ${data.group_id}, ${data.user_id}`,
                true,
              )
              data.bot.pickMember(data.group_id, data.user_id).getInfo(true, true)
              break
            case "group_name":
              Bot.makeLog(
                "info",
                `群名更改：${data.name_new}`,
                `${data.self_id} <= ${data.group_id}, ${data.user_id}`,
                true,
              )
              data.bot.pickGroup(data.group_id).getInfo(true, true)
              break
            case "input_status":
              data.post_type = "internal"
              data.notice_type = "input"
              data.end ??= data.event_type !== 1
              data.message ||= data.status_text || `对方${data.end ? "结束" : "正在"}输入...`
              Bot.makeLog("info", data.message, `${data.self_id} <= ${data.user_id}`, true)
              break
            case "profile_like":
              Bot.makeLog(
                "info",
                `资料卡点赞：${data.times}次`,
                `${data.self_id} <= ${data.operator_id}`,
                true,
              )
              break
            default:
              Bot.makeLog("warn", `未知通知：${logger.magenta(data.raw)}`, data.self_id)
          }
          break
        case "group_card":
          Bot.makeLog(
            "info",
            `群名片更新：${data.card_old} => ${data.card_new}`,
            `${data.self_id} <= ${data.group_id}, ${data.user_id}`,
            true,
          )
          data.bot.pickMember(data.group_id, data.user_id).getInfo(true, true)
          break
        case "offline_file":
          Bot.makeLog(
            "info",
            `离线文件：${Bot.String(data.file)}`,
            `${data.self_id} <= ${data.user_id}`,
            true,
          )
          Bot.em("message.private.friend", {
            ...data,
            post_type: "message",
            message_type: "private",
            sub_type: "friend",
            message: [{ ...data.file, type: "file" }],
            raw_message: `[文件：${data.file.name}]`,
          })
          break
        case "client_status":
          Bot.makeLog(
            "info",
            `客户端${data.online ? "上线" : "下线"}：${Bot.String(data.client)}`,
            data.self_id,
          )
          data.clients = (await data.bot.sendApi("get_online_clients")).clients
          data.bot.clients = data.clients
          break
        case "essence":
          data.notice_type = "group_essence"
          Bot.makeLog(
            "info",
            `群精华消息：${data.operator_id} => ${data.sender_id} ${data.sub_type} ${data.message_id}`,
            `${data.self_id} <= ${data.group_id}`,
            true,
          )
          break
        case "guild_channel_recall":
          Bot.makeLog(
            "info",
            `频道消息撤回：${data.operator_id} => ${data.user_id} ${data.message_id}`,
            `${data.self_id} <= ${data.guild_id}-${data.channel_id}`,
            true,
          )
          break
        case "message_reactions_updated":
          data.notice_type = "guild_message_reactions_updated"
          Bot.makeLog(
            "info",
            `频道消息表情贴：${data.message_id} ${Bot.String(data.current_reactions)}`,
            `${data.self_id} <= ${data.guild_id}-${data.channel_id}, ${data.user_id}`,
            true,
          )
          break
        case "channel_updated":
          data.notice_type = "guild_channel_updated"
          Bot.makeLog(
            "info",
            `子频道更新：${Bot.String(data.old_info)} => ${Bot.String(data.new_info)}`,
            `${data.self_id} <= ${data.guild_id}-${data.channel_id}, ${data.user_id}`,
            true,
          )
          break
        case "channel_created":
          data.notice_type = "guild_channel_created"
          Bot.makeLog(
            "info",
            `子频道创建：${Bot.String(data.channel_info)}`,
            `${data.self_id} <= ${data.guild_id}-${data.channel_id}, ${data.user_id}`,
            true,
          )
          data.bot.getGroupMap()
          break
        case "channel_destroyed":
          data.notice_type = "guild_channel_destroyed"
          Bot.makeLog(
            "info",
            `子频道删除：${Bot.String(data.channel_info)}`,
            `${data.self_id} <= ${data.guild_id}-${data.channel_id}, ${data.user_id}`,
            true,
          )
          data.bot.getGroupMap()
          break
        case "bot_offline":
          data.post_type = "system"
          data.notice_type = "offline"
          Bot.makeLog("info", `${data.tag || "账号下线"}：${data.message}`, data.self_id)
          Bot.sendMasterMsg(`[${data.self_id}] ${data.tag || "账号下线"}：${data.message}`)
          break
        default:
          Bot.makeLog("warn", `未知通知：${logger.magenta(data.raw)}`, data.self_id)
      }

      const parts = data.notice_type.split("_")
      data.notice_type = parts.shift() as string
      const notice = parts.join("_")
      if (notice) data.sub_type = notice

      if (data.guild_id && data.channel_id) {
        data.group_id = `${data.guild_id}-${data.channel_id}`
        Object.defineProperty(data, "friend", {
          get() {
            return this.member || {}
          },
        })
      }

      Bot.em(`${data.post_type}.${data.notice_type}.${data.sub_type}`, data as FrameworkEvent)
    }

    makeRequest(data: OneBotEvent) {
      switch (data.request_type) {
        case "friend":
          Bot.makeLog(
            "info",
            `加好友请求：${data.comment}(${data.flag})`,
            `${data.self_id} <= ${data.user_id}`,
            true,
          )
          data.sub_type = "add"
          data.approve = function (this: OneBotEvent, approve: boolean, remark?: string) {
            return this.bot.setFriendAddRequest(this.flag, approve, remark)
          }
          break
        case "group":
          Bot.makeLog(
            "info",
            `加群请求：${data.sub_type} ${data.comment}(${data.flag})`,
            `${data.self_id} <= ${data.group_id}, ${data.user_id}`,
            true,
          )
          data.approve = function (this: OneBotEvent, approve: boolean, reason?: string) {
            return this.bot.setGroupAddRequest(this.flag, approve, reason, this.sub_type)
          }
          break
        default:
          Bot.makeLog("warn", `未知请求：${logger.magenta(data.raw)}`, data.self_id)
      }

      data.bot.request_list.push(data)
      Bot.em(`${data.post_type}.${data.request_type}.${data.sub_type}`, data as FrameworkEvent)
    }

    heartbeat(data: OneBotEvent) {
      if (data.status) Object.assign(data.bot.stat, data.status)
    }

    makeMeta(data: OneBotEvent, ws: BotSocket) {
      switch (data.meta_event_type) {
        case "heartbeat":
          this.heartbeat(data)
          break
        case "lifecycle":
          this.connect(data, ws)
          break
        default:
          Bot.makeLog("warn", `未知消息：${logger.magenta(data.raw)}`, data.self_id)
      }
    }

    message(raw: WebSocketData, ws: BotSocket) {
      let data: OneBotIncoming
      try {
        data = {
          ...parsePacket<OneBotIncoming>(raw),
          raw: Bot.String(raw),
        }
      } catch (err) {
        return Bot.makeLog("error", ["解码数据失败", raw, err])
      }

      if (data.post_type) {
        if (data.meta_event_type !== "lifecycle" && !Bot.uin.includes(data.self_id)) {
          Bot.makeLog("warn", `找不到对应Bot，忽略消息：${logger.magenta(data.raw)}`, data.self_id)
          return false
        }
        data.bot = Bot[data.self_id] as OneBotClient
        const event = data as OneBotEvent

        switch (data.post_type) {
          case "meta_event":
            return this.makeMeta(event, ws)
          case "message":
            return this.makeMessage(event)
          case "notice":
            return this.makeNotice(event)
          case "request":
            return this.makeRequest(event)
          case "message_sent":
            data.post_type = "message"
            return this.makeMessage(event)
        }
      } else if (data.echo) {
        const cache = this.echo.get(data.echo)
        if (cache) return cache.resolve(data as OneBotIncoming & WireReply<unknown>)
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
