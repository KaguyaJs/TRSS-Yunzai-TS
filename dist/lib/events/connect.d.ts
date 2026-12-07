import EventListener from "../listener/listener.ts";
import type { Client } from "../types/events.ts";
import type { ID } from "../types/core.ts";
/**
 * 监听连接事件
 */
export default class connectEvent extends EventListener {
    constructor();
    execute(e: {
        self_id: ID;
        bot: Client;
    }): Promise<void>;
}
