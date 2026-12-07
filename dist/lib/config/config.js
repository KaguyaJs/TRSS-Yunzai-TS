import YAML from "yaml";
import { bind } from "../../bindings.js";
import fs from "node:fs";
import chokidar from "chokidar";
import _ from "../modules/lodash/index.js";
import EventEmitter from "node:events";
/** 配置文件 */
class Cfg {
    constructor() {
        this.config = {};
        this.watcher = {};
        this.initCfg();
        if (this.getAllCfg("bot").file_watch === false) {
            class FSWatcher extends EventEmitter {
                constructor() {
                    super();
                }
                on() {
                    return this;
                }
                addListener() {
                    return this;
                }
                start() { }
                close() { }
                ref() {
                    return this;
                }
                unref() {
                    return this;
                }
            }
            const watch = new FSWatcher();
            Object.assign(fs, { watch: () => watch });
            Object.assign(chokidar, { watch: () => watch, FSWatcher });
            for (const i in this.watcher) {
                this.watcher[i]?.close();
                delete this.watcher[i];
            }
            this.watch = () => { };
        }
        return new Proxy(this, {
            get: (target, prop) => Reflect.get(target, prop) ?? target.getAllCfg(String(prop)),
        });
    }
    /** 初始化配置 */
    initCfg() {
        const path = "config/config/";
        const pathDef = "config/default_config/";
        const filesDef = fs.readdirSync(pathDef);
        if (fs.existsSync(path)) {
            const files = fs.readdirSync(path);
            for (const i of filesDef)
                if (!files.includes(i))
                    fs.copyFileSync(`${pathDef}${i}`, `${path}${i}`);
        }
        else
            fs.cpSync(pathDef, path, { recursive: true });
    }
    /** 主人账号 */
    get masterQQ() {
        const other = this.getAllCfg("other");
        if (other.masterQQs)
            return other.masterQQs;
        let masterQQ = other.masterQQ || [];
        if (!Array.isArray(masterQQ))
            masterQQ = [masterQQ];
        return (this.config["config.other"].masterQQs = masterQQ.map(i => Number(i) || i));
    }
    /** Bot账号:[主人帐号] */
    get master() {
        const other = this.getAllCfg("other");
        if (other.masters)
            return other.masters;
        let master = other.master || [];
        if (!Array.isArray(master))
            master = [master];
        const masters = {};
        for (const item of master) {
            const parts = item.split(":");
            const bot_id = parts.shift() ?? "";
            const user_id = parts.join(":");
            const users = masters[bot_id];
            if (Array.isArray(users))
                users.push(user_id);
            else
                masters[bot_id] = [user_id];
        }
        return (this.config["config.other"].masters = masters);
    }
    /** 机器人账号 */
    get uin() {
        return Object.keys(this.master);
    }
    get qq() {
        return this.uin;
    }
    /** package.json */
    get package() {
        if (this._package)
            return this._package;
        return (this._package = JSON.parse(fs.readFileSync("package.json", "utf8")));
    }
    /** 群配置 */
    getGroup(bot_id = "", group_id = "") {
        const config = this.getAllCfg("group");
        return {
            ...config.default,
            ...config[`${bot_id}:default`],
            ...config[group_id],
            ...config[`${bot_id}:${group_id}`],
        };
    }
    /** other配置 */
    getOther() {
        return this.getAllCfg("other");
    }
    getdefSet(name) {
        return this.getYaml("default_config", name);
    }
    getConfig(name) {
        return this.getYaml("config", name);
    }
    getAllCfg(name) {
        return {
            ...this.getdefSet(name),
            ...this.getConfig(name),
        };
    }
    getYaml(type, name) {
        const key = `${type}.${name}`;
        if (key in this.config)
            return this.config[key];
        const file = `config/${type}/${name}.yaml`;
        try {
            this.config[key] = YAML.parse(fs.readFileSync(file, "utf8"));
        }
        catch (err) {
            Bot.makeLog("trace", ["读取配置文件", file, "错误", err], "Config");
            return (this.config[key] = undefined);
        }
        this.watch(file, name, type);
        return this.config[key];
    }
    /** 监听配置文件 */
    watch(file, name, type = "default_config") {
        const key = `${type}.${name}`;
        if (this.watcher[key])
            return;
        const watcher = (this.watcher[key] = chokidar.watch(file));
        watcher.on("change", _.debounce(() => {
            delete this.config[key];
            if (typeof Bot !== "object")
                return;
            Bot.makeLog("mark", `[修改配置文件][${type}][${name}]`, "Config");
            if (`change_${name}` in this) {
                const handler = Reflect.get(this, `change_${name}`);
                handler.call(this);
            }
        }, 5000));
    }
    async change_bot() {
        /** 修改日志等级 */
        ;
        (await import("./log.js")).default();
    }
}
const config = new Cfg();
bind.config(config);
export default config;
