import Renderer from "./Renderer.ts";
import type { RenderData } from "../types/renderer.ts";
/**
 * 加载渲染器
 */
declare class RendererLoader {
    renderers: Map<string, Renderer>;
    dir: string;
    watcher: Record<string, unknown>;
    script_renderers: Renderer[];
    noscript_renderers: Renderer[];
    constructor();
    static init(): Promise<RendererLoader>;
    load(): Promise<void>;
    getRenderer(name?: string | null | undefined): this | Renderer;
    render(name: string, data: RenderData): Promise<false | Buffer<ArrayBufferLike> | Buffer<ArrayBufferLike>[] | undefined>;
}
declare const renderer: RendererLoader;
export default renderer;
