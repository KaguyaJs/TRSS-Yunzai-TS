var __rewriteRelativeImportExtension = (this && this.__rewriteRelativeImportExtension) || function (path, preserveJsx) {
    if (typeof path === "string" && /^\.\.?\//.test(path)) {
        return path.replace(/\.(tsx)$|((?:\.d)?)((?:\.[^./]+?)?)\.([cm]?)ts$/i, function (m, tsx, d, ext, cm) {
            return tsx ? preserveJsx ? ".jsx" : ".js" : d && (!ext || !cm) ? m : (d + ext + "." + cm.toLowerCase() + "js");
        });
    }
    return path;
};
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { bind } from "../../bindings.js";
import yaml from "yaml";
import lodash from "../modules/lodash/index.js";
import cfg from "../config/config.js";
import Renderer from "./Renderer.js";
/** 全局变量 Renderer */
global.Renderer = Renderer;
/**
 * 加载渲染器
 */
class RendererLoader {
    constructor() {
        this.renderers = new Map();
        this.dir = "renderers";
        // TODO 渲染器热加载
        this.watcher = {};
    }
    static async init() {
        const render = new RendererLoader();
        await render.load();
        return render;
    }
    async load() {
        const subFolders = fs
            .readdirSync(this.dir, { withFileTypes: true })
            .filter(dirent => dirent.isDirectory());
        for (const subFolder of subFolders) {
            const name = subFolder.name;
            try {
                const entry = pathToFileURL(path.resolve(this.dir, name, "index.js"));
                const rendererFn = (await import(__rewriteRelativeImportExtension(entry.href))).default;
                const configFile = `${this.dir}/${name}/config.yaml`;
                const rendererCfg = fs.existsSync(configFile)
                    ? yaml.parse(fs.readFileSync(configFile, "utf8"))
                    : {};
                const renderer = rendererFn(rendererCfg);
                if (!renderer.id ||
                    !renderer.type ||
                    !renderer.render ||
                    !lodash.isFunction(renderer.render)) {
                    logger.warn("渲染后端 " + (renderer.id || subFolder.name) + " 不可用");
                }
                this.renderers.set(renderer.id, renderer);
                logger.info(`加载渲染后端 ${renderer.id}`);
            }
            catch (err) {
                logger.error(`渲染后端 ${name} 加载失败`);
                logger.error(err);
            }
        }
        const renderers = [...this.renderers.values()];
        this.script_renderers = [
            ...renderers.filter(i => i.support_script),
            ...renderers.filter(i => !i.support_script),
        ];
        this.noscript_renderers = [
            ...renderers.filter(i => !i.support_script),
            ...renderers.filter(i => i.support_script),
        ];
    }
    getRenderer(name = cfg.renderer?.name) {
        return this.renderers.get(name) || this;
    }
    async render(name, data) {
        const html = Renderer.readTpl(data.tplFile);
        if (!html)
            return false;
        for (const i of html.includes("</script>") ? this.script_renderers : this.noscript_renderers)
            try {
                const res = await i.render(name, data);
                if (res)
                    return res;
            }
            catch (err) {
                logger.error(`渲染后端 ${i.id} 渲染错误`, err);
            }
    }
}
const renderer = await RendererLoader.init();
bind.renderer(renderer);
export default renderer;
