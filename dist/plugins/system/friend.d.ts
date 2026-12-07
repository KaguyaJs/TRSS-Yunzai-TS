import type { RequestEvent } from "../../lib/types/events.ts";
export declare class friend extends plugin<RequestEvent> {
    constructor();
    accept(): Promise<void>;
}
