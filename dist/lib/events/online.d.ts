import EventListener from "../listener/listener.ts";
/**
 * 监听上线事件
 */
export default class onlineEvent extends EventListener {
    constructor();
    execute(): Promise<void>;
}
