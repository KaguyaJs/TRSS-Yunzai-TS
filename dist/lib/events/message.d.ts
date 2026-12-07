import EventListener from "../listener/listener.ts";
import type { FrameworkEvent } from "../types/events.ts";
/**
 * 监听群聊消息
 */
export default class messageEvent extends EventListener {
    constructor();
    execute(e: FrameworkEvent): Promise<void>;
}
