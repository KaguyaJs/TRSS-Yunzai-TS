import type { RequestEvent } from "../../lib/types/events.ts";
export declare class invite extends plugin<RequestEvent> {
    constructor();
    accept(): Promise<void>;
}
