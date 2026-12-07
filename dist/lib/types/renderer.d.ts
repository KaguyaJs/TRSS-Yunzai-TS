import type { Buffer } from "node:buffer";
import type { GoToOptions, ScreenshotOptions } from "puppeteer";
import type { MaybePromise } from "./core.ts";
export interface RenderData {
    tplFile?: string | undefined;
    saveId?: string | number | undefined;
    save_id?: string | number | undefined;
    resPath?: string | undefined;
    imgType?: ScreenshotOptions["type"] | undefined;
    quality?: number | undefined;
    omitBackground?: boolean | undefined;
    path?: ScreenshotOptions["path"] | undefined;
    multiPage?: boolean | undefined;
    multiPageHeight?: number | undefined;
    pageGotoParams?: GoToOptions | undefined;
    [extension: string]: unknown;
}
export type RenderResult = Buffer | Buffer[] | false | void;
export type Render = (name: string, data: RenderData) => MaybePromise<RenderResult>;
export interface RendererOptions {
    id?: string | undefined;
    type?: string | undefined;
    render?: string | undefined;
    support_script?: boolean | undefined;
}
type ImageSegment = ReturnType<typeof import("../modules/oicq/index.ts").segment.image>;
export interface ScreenshotCompatibility {
    screenshot(name: string, data: RenderData): Promise<ImageSegment | false | void>;
    screenshots(name: string, data: RenderData): Promise<(ImageSegment | false)[] | false>;
}
export {};
