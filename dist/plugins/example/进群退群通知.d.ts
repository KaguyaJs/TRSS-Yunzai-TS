import type { NoticeEvent } from "../../lib/types/events.ts";
export declare class newcomer extends plugin<NoticeEvent> {
    constructor();
    /** 接受到消息都会执行一次 */
    accept(): Promise<void>;
}
export declare class outNotice extends plugin<NoticeEvent> {
    tips: string;
    constructor();
    accept(): Promise<void>;
}
