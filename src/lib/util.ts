import fs from "node:fs/promises"
import { bind } from "../bindings.ts"
import timers from "node:timers/promises"
import path from "node:path"
import util from "node:util"
import { exec, execFile, spawn } from "node:child_process"
import { fileTypeFromBuffer } from "file-type"
import md5 from "./modules/md5/index.ts"
import { ulid } from "ulid"
import cfg from "./config/config.ts"
import type { Dirent, GlobOptions, GlobOptionsWithoutFileTypes, Stats, StatOptions, MakeDirectoryOptions, RmOptions, PathLike } from "node:fs"
import type { ExecOptions as NodeExecOptions } from "node:child_process"
import type { EventEmitter } from "node:events"
import type { BufferOptions, CmdStartOptions, ExecOptions, ExecResult, FileTypeInput, FileDescriptor, LogLevel, LogObjectOptions, MaybePromise } from "./types/core.ts"
import type { DatabaseMap, PersistentMap, WritableMap } from "./types/storage.ts"

const utilInstance = new (class {
  declare stat: { start_time: number } | undefined

  makeLogID(id?: unknown) {
    if (!id) return cfg.bot.log_align || "TRSSYz"
    if (!cfg.bot.log_align) return id
    let text = typeof id === "string" ? id : this.String(id)
    const length = (cfg.bot.log_align.length - text.length) / 2
    if (length > 0) text = `${" ".repeat(Math.ceil(length))}${text}${" ".repeat(Math.floor(length))}`
    else if (length < 0) text = `${text.slice(0, cfg.bot.log_align.length - 1)}.`
    return text
  }

  isLogLevelEnabled(level: LogLevel) {
    let target
    switch (level) {
      case "trace":
      case "debug":
      case "info":
        target = logger.logger.defaultLogger
        break
      case "warn":
      case "mark":
        target = logger.logger.commandLogger
        break
      case "error":
      case "fatal":
        target = logger.logger.errorLogger
        break
    }
    return target?.isLevelEnabled?.(level) ?? true
  }

  makeLog(level: LogLevel, msg: unknown, id?: unknown, force?: boolean) {
    if (!this.isLogLevelEnabled(level)) return
    const log = []
    if (id !== false) log.push(logger.blue(`[${force ? id : this.makeLogID(id)}]`))
    for (const i of Array.isArray(msg) ? msg : [msg]) log.push(this.Loging(i))
    logger.logger[level](...log)
  }

  makeError<T extends object[]>(msg: string | undefined, ...obj: T): Error & T[number] {
    return Object.assign(Error(msg), ...obj)
  }

  async fsStat(path: PathLike, opts?: StatOptions & { bigint?: false }): Promise<Stats | false> {
    try {
      return await fs.stat(path, opts)
    } catch (err) {
      this.makeLog("trace", ["获取", path, "状态错误", err])
      return false
    }
  }

  async mkdir(dir: PathLike, opts?: MakeDirectoryOptions) {
    try {
      await fs.mkdir(dir, { recursive: true, ...opts })
      return true
    } catch (err) {
      this.makeLog("error", ["创建", dir, "错误", err])
      return false
    }
  }

  async rm(file: PathLike, opts?: RmOptions) {
    try {
      await fs.rm(file, { force: true, recursive: true, ...opts })
      return true
    } catch (err) {
      this.makeLog("error", ["删除", file, "错误", err])
      return false
    }
  }

  glob(path: string, opts?: GlobOptionsWithoutFileTypes & { force?: boolean }): Promise<string[]>
  glob(path: string, opts: GlobOptions & { force?: boolean }): Promise<(string | Dirent)[]>
  async glob(path: string, opts: (GlobOptions | GlobOptionsWithoutFileTypes) & { force?: boolean } = {}) {
    if (!opts.force && (await this.fsStat(path))) return [path]
    if (!fs.glob) return []
    const array: (string | Dirent)[] = []
    try {
      for await (const i of fs.glob(path, opts as GlobOptions)) array.push(i)
    } catch (err) {
      this.makeLog("error", ["匹配", path, "错误", err])
    }
    return array
  }

  async download(url: string, file?: string, opts?: BufferOptions) {
    let buffer
    const stat = file && await this.fsStat(file)
    if (!file || (stat && stat.isDirectory())) {
      const type = await this.fileType({ file: url }, opts)
      file = file ? path.join(file, type.name as string) : type.name as string
      buffer = type.buffer
    } else {
      await this.mkdir(path.dirname(file))
      buffer = await this.Buffer(url, opts)
    }
    await fs.writeFile(file, buffer as Buffer | string)
    return { url, file, buffer: buffer as Buffer | string }
  }

  makeMap<K, V>(parent_map: DatabaseMap, parent_key: string, map: Map<K, V>): PersistentMap<K, V> {
    const save = async () => {
      try {
        await parent_map.db.put(parent_key, { map_array: Array.from(map) })
      } catch (err) {
        this.makeLog("error", ["写入", parent_map.db.location, parent_key, "错误", map, err])
      }
    }

    const set = map.set.bind(map)
    Object.defineProperty(map, "set", {
      value: async (key: K, value: V) => {
        if (JSON.stringify(map.get(key)) !== JSON.stringify(value)) {
          set(key, value)
          await save()
        }
        return map
      },
    })
    const del = map.delete.bind(map)
    Object.defineProperty(map, "delete", {
      value: async (key: K) => {
        if (!del(key)) return false
        await save()
        return true
      },
    })
    const view: Omit<Map<K, V>, "set" | "delete"> = map
    return view as PersistentMap<K, V>
  }

  async setMap(map: DatabaseMap, set: (key: string, value: unknown) => unknown, key: string, value: unknown) {
    try {
      if (value instanceof Map) {
        set(key, this.makeMap(map, key, value))
        await map.db.put(key, { map_array: Array.from(value) })
      } else if (JSON.stringify(map.get(key)) !== JSON.stringify(value)) {
        set(key, value)
        await map.db.put(key, value)
      }
    } catch (err) {
      this.makeLog("error", ["写入", map.db.location, key, "错误", value, err])
    }
    return map
  }

  async delMap(map: DatabaseMap, del: (key: string) => boolean, key: string) {
    if (!del(key)) return false
    try {
      await map.db.del(key)
    } catch (err) {
      this.makeLog("error", ["删除", map.db.location, key, "错误", err])
    }
    return true
  }

  async importMap<TMap extends WritableMap>(dir: string, map: TMap): Promise<TMap> {
    for (const i of await fs.readdir(dir)) {
      const path = `${dir}/${i}`
      try {
        await map.set(
          i,
          (await this.fsStat(path) as Stats).isDirectory()
            ? await this.importMap(path, new Map())
            : JSON.parse(await fs.readFile(path, "utf8")),
        )
      } catch (err) {
        this.makeLog("error", ["读取", path, "错误", err])
      }
      await this.rm(path)
    }
    await this.rm(dir)
    return map
  }

  async getMap(dir: string): Promise<Map<string, unknown> | PersistentMap<string, unknown>> {
    const map = new Map<string, unknown>()
    const db = new (await import("level")).Level<string, unknown>(`${dir}-leveldb`, { valueEncoding: "json" })
    try {
      await db.open()
      for await (let [key, value] of db.iterator()) {
        if (typeof value === "object" && (value as { map_array?: [unknown, unknown][] }).map_array)
          value = this.makeMap(map as DatabaseMap, key, new Map((value as { map_array: [unknown, unknown][] }).map_array))
        map.set(key, value)
      }
    } catch (err) {
      this.makeLog("error", ["打开", dir, "数据库错误", err])
      return map
    }

    Object.defineProperty(map, "db", { value: db })
    const set = map.set.bind(map)
    Object.defineProperty(map, "set", {
      value: (key: string, value: unknown) => this.setMap(map as DatabaseMap, set, key, value),
    })
    const del = map.delete.bind(map)
    Object.defineProperty(map, "delete", {
      value: (key: string) => this.delMap(map as DatabaseMap, del, key),
    })

    if (await this.fsStat(dir)) await this.importMap(dir, map)
    const view: Omit<Map<string, unknown>, "set" | "delete"> = map
    return view as PersistentMap<string, unknown>
  }

  StringOrNull(data: unknown) {
    if (typeof data === "object" && typeof (data as { toString?: unknown }).toString !== "function") return "[object null]"
    return String(data)
  }

  StringOrBuffer(data: Buffer, base64: true): string
  StringOrBuffer(data: Buffer, base64?: boolean): string | Buffer
  StringOrBuffer(data: Buffer, base64?: boolean): string | Buffer {
    const string = String(data)
    return string.includes("\ufffd") || string.includes("\u0000")
      ? base64
        ? `base64://${data.toString("base64")}`
        : data
      : string
  }

  getCircularReplacer() {
    const _this_ = this,
      ancestors: object[] = []
    return function (this: unknown, key: string, value: unknown): unknown {
      switch (typeof value) {
        case "function":
        case "bigint":
          return String(value)
        case "object":
          if (value === null) return null
          if (value instanceof Map || value instanceof Set) return Array.from(value)
          if (value instanceof Error) return value.stack
          if ("type" in value && value.type === "Buffer" && "data" in value && Array.isArray(value.data))
            try {
              const from = Buffer.from as typeof Buffer.from & ((data: object) => Buffer)
              return _this_.StringOrBuffer(from(value), true)
            } catch {}
          break
        default:
          return value
      }
      while (ancestors.length > 0 && ancestors.at(-1) !== this) ancestors.pop()
      if (ancestors.includes(value)) return `[Circular ${_this_.StringOrNull(value)}]`
      ancestors.push(value)
      return value
    }
  }

  String(data: unknown, opts?: string | number): string {
    switch (typeof data) {
      case "string":
        return data
      case "function":
        return String(data)
      case "object":
        if (data instanceof Error) return data.stack as string
        if (Buffer.isBuffer(data)) return this.StringOrBuffer(data, true)
        if (data instanceof URL) return String(data)
    }

    try {
      return JSON.stringify(data, this.getCircularReplacer(), opts) || this.StringOrNull(data)
    } catch (err) {
      return this.StringOrNull(data)
    }
  }

  Loging(data: unknown, opts: boolean | LogObjectOptions = cfg.bot.log_object): string {
    if (typeof data === "string") {
    } else if (!opts) data = this.StringOrNull(data)
    else
      data = util.inspect(data, {
        depth: 10,
        colors: true,
        showHidden: true,
        showProxy: true,
        getters: true,
        breakLength: 100,
        maxArrayLength: 100,
        maxStringLength: 1000,
        ...(typeof opts === "object" ? opts : {}),
      })

    const length = (opts as LogObjectOptions).length || cfg.bot.log_length
    const text = data as string
    if (text.length > length)
      data = `${text.slice(0, length)}${logger.gray(`... ${text.length - length} more characters`)}`
    return data as string
  }

  async Buffer(data: unknown, opts: BufferOptions = {}): Promise<string | Buffer> {
    let result: string | Buffer
    if (!Buffer.isBuffer(data)) {
      const text = this.String(data)
      result = text
      if (text.startsWith("base64://")) {
        result = Buffer.from(text.replace("base64://", ""), "base64")
      } else if (text.match(/^https?:\/\//)) {
        if (opts.http) return text
        result = Buffer.from(await (await fetch(text, opts)).arrayBuffer())
      } else {
        const file = text.replace(/^file:\/\//, "")
        if (await this.fsStat(file)) {
          if (opts.file) return `file://${path.resolve(file)}`
          const buffer = await fs.readFile(file)
          if (typeof opts.size === "number" && buffer.length > opts.size)
            return `file://${path.resolve(file)}`
          return buffer
        }
      }
    } else result = data

    if (typeof opts.size === "number" && result.length > opts.size) {
      const file = path.join("temp", ulid())
      await fs.writeFile(file, result)
      setTimeout(this.rm.bind(this, file, {}), 60000)
      result = `file://${path.resolve(file)}`
    }
    return result
  }

  async fileType(data: FileTypeInput, opts: BufferOptions = {}): Promise<FileDescriptor> {
    const file: FileDescriptor = { name: data.name }
    try {
      if (Buffer.isBuffer(data.file)) {
        file.url = data.name || "Buffer"
        file.buffer = data.file
      } else {
        file.url = (data.file as string).replace(/^base64:\/\/.*/, "base64://...")
        file.buffer = await this.Buffer(data.file, {
          ...opts,
          size: undefined,
        })
      }
      if (Buffer.isBuffer(file.buffer)) {
        file.type = (await fileTypeFromBuffer(file.buffer)) || {}
        file.md5 = md5(file.buffer)
        file.name ??= `${Date.now().toString(36)}.${file.md5.slice(0, 8)}.${file.type.ext}`
        if (typeof opts.size === "number" && file.buffer.length > opts.size)
          file.buffer = await this.Buffer(data.file, opts)
      }
    } catch (err) {
      this.makeLog("error", ["文件类型检测错误", file, err])
    }
    file.name ??= `${Date.now().toString(36)}-${path.basename(file.url as string)}`
    return file
  }

  async exec(cmd: string | string[], opts: ExecOptions = {}): Promise<ExecResult> {
    const { promise, resolve } = Promise.withResolvers<ExecResult>()
    const name = logger.cyan(this.String(cmd))
    this.makeLog(opts.quiet ? "debug" : "mark", name, "Command")
    opts.encoding ??= "buffer"
    const callback = (error: Error | null, stdout: Buffer | string, stderr: Buffer | string) => {
      const raw = { stdout, stderr }
      stdout = String(stdout).trim()
      stderr = String(stderr).trim()
      resolve({ error, stdout, stderr, raw })
      this.makeLog(
        opts.quiet ? "debug" : "mark",
        `${name} ${logger.green(`[完成${this.getTimeDiff(start_time)}]`)} ${stdout ? `\n${stdout}` : ""}${stderr ? logger.red(`\n${stderr}`) : ""}`,
        "Command",
      )
      if (error) this.makeLog(opts.quiet ? "debug" : "error", error, "Command")
    }
    const start_time = Date.now()
    if (Array.isArray(cmd)) execFile(cmd.shift() as string, cmd, opts as NodeExecOptions, callback)
    else exec(cmd, opts as NodeExecOptions, callback)
    return promise
  }

  async cmdPath(cmd: string, opts: ExecOptions = {}) {
    const ret = await this.exec(
      `${process.platform === "win32" ? "where" : "command -v"} "${cmd}"`,
      { quiet: true, ...opts },
    )
    return ret.error ? false : ret.stdout
  }

  cmdStart(cmd: string, args: string[] = [], opts: CmdStartOptions = {}) {
    if (process.platform === "win32") {
      args = ["/c", "start", "", cmd, ...args]
      cmd = "cmd"
    }
    this.makeLog(
      opts.quiet ? "debug" : "mark",
      [logger.cyan(cmd), logger.green(args.join(" "))],
      "CMDStart",
    )
    return spawn(cmd, args, { stdio: "inherit", detached: true, ...opts })
  }

  getTimeDiff(time1 = (this.stat?.start_time as number) * 1000, time2 = Date.now()) {
    let time = time2 - time1
    const ms = time % 1000
    time = Math.floor(time / 1000)
    const sec = time % 60
    time = Math.floor(time / 60)
    const min = time % 60
    time = Math.floor(time / 60)
    const hour = time % 24
    time = Math.floor(time / 24)

    let ret = ""
    if (time) ret += `${time}天`
    if (hour) ret += `${hour}时`
    if (min) ret += `${min}分`
    if (sec) ret += `${sec}秒`
    if (ms) ret += ms
    return ret || "0秒"
  }

  promiseEvent(event: EventEmitter, resolve: string, reject?: string | false, timeout?: number) {
    const listener: PromiseWithResolvers<unknown> & { timeout?: NodeJS.Timeout } = Promise.withResolvers()
    event.once(resolve, listener.resolve)
    if (reject) event.once(reject, listener.reject)
    if (timeout)
      listener.timeout = setTimeout(
        () =>
          listener.reject(
            Object.assign(Error("等待事件超时"), { event, resolve, reject, timeout }),
          ),
        timeout,
      )
    return listener.promise.finally(() => {
      event.off(resolve, listener.resolve)
      if (reject) event.off(reject, listener.reject)
      if (timeout) clearTimeout(listener.timeout)
    })
  }

  sleepTimeout = Symbol("timeout")
  sleep<T = never>(time: number, promise?: PromiseLike<T> | T): Promise<T | symbol> {
    if (promise) return Promise.race([promise, this.sleep(time)])
    return timers.setTimeout(time, this.sleepTimeout)
  }

  debounceTime = Symbol("debounceTime")
  debounce<Args extends unknown[], Result>(func: (...args: Args) => MaybePromise<Result>, time = 5000) {
    const debounceTime = this.debounceTime
    let promise: false | (PromiseWithResolvers<Result> & { start?: boolean; timeout?: NodeJS.Timeout }) = false
    function ret(this: Record<symbol, number | undefined> | void, ...args: Args): Promise<Result> {
      if (promise) {
        if (promise.start)
          return (async () => {
            try {
              await (promise && promise.promise)
            } finally {
              return ret.apply(Object.assign({ [debounceTime]: time }, this), args)
            }
          })()
        else clearTimeout(promise.timeout)
      } else {
        promise = Promise.withResolvers()
      }

      promise.timeout = setTimeout(async () => {
        try {
          if (!promise) return
          promise.start = true
          promise.resolve(await func.apply(this, args))
        } catch (err) {
          if (promise) promise.reject(err)
        } finally {
          promise = false
        }
      }, this?.[debounceTime] ?? 0)
      return promise.promise
    }
    return ret
  }
})()

bind.util(utilInstance)
export default utilInstance
