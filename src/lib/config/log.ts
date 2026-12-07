import log4js from "log4js"
import { bind } from "../../bindings.ts"
import { Chalk } from "chalk"
import cfg from "./config.ts"
import fs from "node:fs"
import type { Logger, LogLevel } from "../types/core.ts"

/**
 * 设置日志样式
 */
export default function setLog() {
  /** 调整error日志等级 */
  // log4js.levels.levels[5].level = Number.MAX_VALUE
  // log4js.levels.levels.sort((a, b) => a.level - b.level)

  log4js.configure({
    appenders: {
      stderr: {
        type: "stderr",
        layout: {
          type: "pattern",
          pattern: "%[[%d{hh:mm:ss.SSS}][%4.4p]%]%m",
        },
      },
      stdout: {
        type: "stdout",
        layout: {
          type: "pattern",
          pattern: "%[[%d{hh:mm:ss.SSS}][%4.4p]%]%m",
        },
      },
      command: {
        type: "dateFile",
        filename: "logs/command",
        pattern: "yyyy-MM-dd.log",
        numBackups: 180,
        alwaysIncludePattern: true,
        layout: {
          type: "pattern",
          pattern: "[%d{hh:mm:ss.SSS}][%4.4p]%m",
        },
        compress: true,
      },
      error: {
        type: "file",
        filename: "logs/error.log",
        layout: {
          type: "pattern",
          pattern: "[%d{hh:mm:ss.SSS}][%4.4p]%m",
        },
      },
    },
    categories: {
      default: { appenders: ["stdout"], level: cfg.bot.log_level },
      command: { appenders: ["stdout", "command"], level: "warn" },
      error: { appenders: ["stderr", "command", "error"], level: "error" },
    },
  })

  /** 全局变量 logger */
  const chalk = new Chalk({ level: 3 }) as Logger
  chalk.logger = {
    defaultLogger: log4js.getLogger("message"),
    commandLogger: log4js.getLogger("command"),
    errorLogger: log4js.getLogger("error"),
    trace(...args: [message?: unknown, ...args: unknown[]]) {
      return this.defaultLogger.trace(...args)
    },
    debug(...args: [message?: unknown, ...args: unknown[]]) {
      return this.defaultLogger.debug(...args)
    },
    info(...args: [message?: unknown, ...args: unknown[]]) {
      return this.defaultLogger.info(...args)
    },
    warn(...args: [message?: unknown, ...args: unknown[]]) {
      return this.commandLogger.warn(...args)
    },
    error(...args: [message?: unknown, ...args: unknown[]]) {
      return this.errorLogger.error(...args)
    },
    fatal(...args: [message?: unknown, ...args: unknown[]]) {
      return this.errorLogger.fatal(...args)
    },
    mark(...args: [message?: unknown, ...args: unknown[]]) {
      return this.commandLogger.mark(...args)
    },
  }
  const defid = chalk.blue(`[${cfg.bot.log_align || "TRSSYz"}]`)
  for (const i in chalk.logger)
    if (typeof Reflect.get(chalk.logger, i) == "function") {
      const level = i as LogLevel
      chalk[level] = (...args: unknown[]) => chalk.logger[level](defid, ...args)
    }
  bind.logger(chalk)
}
