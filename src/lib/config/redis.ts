import cfg from "./config.ts"
import { bind } from "../../bindings.ts"
import { createClient } from "redis"
import { spawn } from "node:child_process"
import type { RedisClientOptions } from "redis"
import type { RedisProcess } from "../types/core.ts"

export type RedisClient = ReturnType<typeof createClient> & {
  class: Redis
  process?: RedisProcess | undefined
}
type ConnectionOptions = Omit<RedisClientOptions, "username" | "password"> & {
  socket: { host: string; port: number }
  username?: string | null | undefined
  password?: string | null | undefined
}

/**
 * 初始化全局redis客户端
 */
export default async function redisInit() {
  const rc = cfg.redis
  const client = await new Redis(
    {
      socket: {
        host: rc.host,
        port: rc.port,
      },
      username: rc.username,
      password: rc.password,
      database: rc.db,
    },
    true,
  ).connect()
  bind.redis(client as RedisClient)
  return client
}

export class Redis {
  declare opts: ConnectionOptions
  declare redis: RedisClient
  declare exit: boolean | undefined
  declare lock: boolean | undefined
  declare err: unknown

  constructor(opts: ConnectionOptions, exit?: boolean) {
    Bot.makeLog(
      "info",
      `正在连接 ${logger.cyan(`redis://${opts.socket.host}:${opts.socket.port}/${opts.database}`)}`,
      "Redis",
    )
    this.opts = opts
    this.redis = createClient(opts as RedisClientOptions) as RedisClient
    this.redis.class = this
    this.exit = exit
  }

  async connect(force?: boolean): Promise<RedisClient | false | undefined> {
    if (this.lock && !force) return
    this.lock = true

    try {
      await this.redis.connect()
    } catch (err) {
      await this.redis.disconnect().catch(err => Bot.makeLog("error", err, "Redis"))
      this.err = err
      if (!force) return this.start()
      return false
    }

    for (let i = 0; i < 15; i++) {
      try {
        const id = Date.now().toString(36)
        if ((await this.redis.ping(id)) === id) break
      } catch (err) {
        Bot.makeLog("error", err, "Redis")
      }
      await Bot.sleep(1000)
    }

    this.lock = false
    return this.redis.once("error", this.onerror)
  }

  async start(): Promise<RedisClient | false> {
    if (this.opts.socket.host !== "127.0.0.1") {
      Bot.makeLog("error", ["连接错误，请确认连接地址正确", this.err], "Redis")
      if (this.exit) await Bot.exit()
      return false
    }

    const cmd = [cfg.redis.path, "--port", String(this.opts.socket.port), ...(await this.aarch64())]
    Bot.makeLog("info", ["正在启动", logger.cyan(cmd.join(" "))], "Redis")
    const redisProcess = spawn(cmd[0] as string, cmd.slice(1)) as RedisProcess
    redisProcess
      .on("error", err => {
        Bot.makeLog("error", ["启动错误", err], "Redis")
        redisProcess.exit = true
      })
      .on("exit", () => (redisProcess.exit = true))
    redisProcess.stdout?.on("data", data => Bot.makeLog("info", Bot.String(data).trim(), "Redis"))
    redisProcess.stderr?.on("data", data => Bot.makeLog("error", Bot.String(data).trim(), "Redis"))
    this.redis.process = redisProcess

    for (let i = 0; i < 15; i++) {
      await Bot.sleep(1000)
      if (redisProcess.exit) break
      const ret = await this.connect(true)
      if (ret) return ret
    }

    Bot.makeLog("error", ["连接错误", this.err], "Redis")
    redisProcess.kill()
    if (this.exit) await Bot.exit()
    return false
  }

  onerror = async (err: unknown) => {
    Bot.makeLog("error", err, "Redis")
    await this.redis.disconnect().catch(err => Bot.makeLog("error", err, "Redis"))
    if (this.redis.process) this.redis.process.kill()
    return this.connect()
  }

  async aarch64() {
    if (process.platform === "win32" || process.arch !== "arm64") return []
    /** 判断redis版本 */
    const result = await Bot.exec(`"${cfg.redis.path}" -v`)
    if (result.stdout?.match) {
      const version = result.stdout.match(/v=(\d)./)
      /** 忽略arm警告 */
      if (version && Number(version[1]) >= 6) return ["--ignore-warnings", "ARM64-COW-BUG"]
    }
    return []
  }
}
