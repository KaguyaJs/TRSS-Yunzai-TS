export class Echo extends plugin {
  constructor() {
    super({ name: "legacy-echo", rule: [{ reg: /^#legacy /, fnc: "echo" }] })
  }

  echo() {
    return this.reply(this.e.msg.slice(8))
  }
}
