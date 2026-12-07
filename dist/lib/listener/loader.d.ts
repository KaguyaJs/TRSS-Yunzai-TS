import type { Adapter } from "../types/events.ts";
/**
 * 加载监听事件
 */
declare class ListenerLoader {
    /**
     * 监听事件加载
     */
    load(): Promise<void>;
    loadEvent(file: string): Promise<void>;
    loadAdapter(adapter: Adapter): Promise<void>;
}
declare const _default: ListenerLoader;
export default _default;
