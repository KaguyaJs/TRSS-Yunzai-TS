import readline from "node:readline/promises"
import fs from "node:fs/promises"
import path from "node:path"
import { spawn } from "node:child_process"
import type { FileDescriptor, FileInput, ForwardNode, ID, MessageElement, Sendable } from "../../lib/types/core.ts"
import type { Client, Friend, Group } from "../../lib/types/events.ts"

type StdinInterface = readline.Interface & { history: string[]; historySize: number }
interface StdinClient extends Client { sdk: StdinInterface; pickFriend(): StdinContact }
type StdinContact = Friend & Group

Bot.adapter.push(
  new (class stdinAdapter {
    id = "stdin"
    name = "标准输入"
    path = "data/stdin/"
    catimg: (file: string) => Promise<number | null> | void = file =>
      new Promise<number | null>(resolve =>
        spawn("catimg", ["-l0", file], { stdio: "inherit" })
          .on("error", () => (this.catimg = () => {}))
          .on("close", resolve),
      )

    async sendMsg(msg: Sendable): Promise<{ message_id: string }> {
      for (const item of Array.isArray(msg) ? msg : [msg]) {
        const i = (typeof item != "object" ? { type: "text", text: item } : item) as MessageElement

        let file: FileDescriptor | undefined
        if (i.file) {
          file = await Bot.fileType(i as MessageElement & { file: FileInput })
          if (Buffer.isBuffer(file.buffer)) {
            file.path = `${this.path}${file.name}`
            await fs.writeFile(file.path, file.buffer)
            file.url = `${file.url}\n路径: ${logger.cyan(file.path)}\n网址: ${logger.green(await Bot.fileToUrl(file))}`
          }
        }

        switch (i.type) {
          case "text":
            if ((i.text as string).match("\n")) i.text = `发送文本: \n${i.text}`
            Bot.makeLog("info", i.text, this.id)
            break
          case "image":
            await this.catimg((file as FileDescriptor).path as string)
            Bot.makeLog("info", `发送图片: ${(file as FileDescriptor).url}`, this.id)
            break
          case "record":
            Bot.makeLog("info", `发送音频: ${(file as FileDescriptor).url}`, this.id)
            break
          case "video":
            Bot.makeLog("info", `发送视频: ${(file as FileDescriptor).url}`, this.id)
            break
          case "file":
            Bot.makeLog("info", `发送文件: ${(file as FileDescriptor).url}`, this.id)
            break
          case "reply":
            break
          case "at":
            break
          case "node":
            Bot.sendForwardMsg(msg => this.sendMsg(msg), i.data as ForwardNode | ForwardNode[])
            break
          default:
            Bot.makeLog("info", i, this.id)
        }
      }
      return { message_id: Date.now().toString(36) }
    }

    recallMsg(message_id: ID | ID[]) {
      Bot.makeLog("info", `撤回消息: ${message_id}`, this.id)
    }

    async sendFile(file: FileInput, name = path.basename(file as string)) {
      return this.sendMsg(segment.file(file, name))
    }

    pickFriend(): StdinContact {
      return {
        sendMsg: msg => this.sendMsg(msg),
        recallMsg: message_id => this.recallMsg(message_id),
        sendFile: (file, name) => this.sendFile(file, name),
        pickMember: function () {
          return this
        },
      }
    }

    message(msg: string) {
      fs.appendFile(`${this.path}history`, `${Date.now().toString(36)}:${msg}\n`, "utf8")
      const data = {
        bot: Bot[this.id],
        self_id: this.id,
        user_id: this.id,
        post_type: "message",
        message_type: "private",
        sender: { user_id: this.id, nickname: this.name },
        message: [{ type: "text", text: msg }],
        raw_message: msg,
      }
      Bot.makeLog("info", `系统消息: ${data.raw_message}`, this.id)
      Bot.em(`${data.post_type}.${data.message_type}`, data)
    }

    async load(force?: boolean) {
      if (!(process.stdin.isTTY || process.env.FORCE_TTY || force)) return

      await Bot.mkdir(this.path)
      const account: StdinClient = {
        adapter: this,
        sdk: readline
          .createInterface({
            input: process.stdin,
            output: process.stderr,
          })
          .on("line", data => this.message(String(data)))
          .on("close", Bot.exit.bind(Bot, 5)) as StdinInterface,

        uin: this.id,
        nickname: this.name,
        version: { id: this.id, name: this.name },

        pickFriend: () => this.pickFriend(),
        get stat() {
          return Bot.stat
        },
        get pickUser() {
          return this.pickFriend
        },
        get pickMember() {
          return this.pickFriend
        },
        get pickGroup() {
          return this.pickFriend
        },

        fl: new Map().set(this.id, {
          user_id: this.id,
          nickname: this.name,
          group_id: this.id,
          group_name: this.name,
        }),
        get gl() {
          return this.fl
        },
        gml: new Map(),
      }
      Bot[this.id] = account
      account.gml.set(this.id, account.fl)

      try {
        account.sdk.history = (await fs.readFile(`${this.path}history`, "utf8"))
          .split("\n")
          .slice(-account.sdk.historySize - 1, -1)
          .map(i => i.replace(/^[0-9a-z]+?:/, ""))
          .reverse()
      } catch (err) {
        Bot.makeLog("trace", err, this.id)
      }

      Bot.makeLog("mark", `${this.name}(${this.id}) 已连接`, this.id)
      Bot.em(`connect.${this.id}`, { self_id: this.id })
    }
  })(),
)
