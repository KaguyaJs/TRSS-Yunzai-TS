import { Plugin, segment, type MessageEvent } from "trss-yunzai"

export default class Echo extends Plugin<MessageEvent> {
  constructor() {
    super({ name: "typed-echo", rule: [{ reg: /^#echo /, fnc: "echo" }] })
  }

  echo() {
    return this.reply([segment.at(this.e.user_id), this.e.msg.slice(6)])
  }
}
