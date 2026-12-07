import type { NoticeEvent } from "../../lib/types/events.ts";
export declare class quit extends plugin<NoticeEvent> {
    constructor();
    accept(): Promise<false | undefined>;
}
