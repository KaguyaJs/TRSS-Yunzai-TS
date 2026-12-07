import type { CustomSegment, FileInput, ID, SegmentExtensions } from "../../types/core.ts";
declare const baseSegment: {
    custom<Tag extends string, Data extends object>(type: Tag, data: Data): CustomSegment<Tag, Data>;
    raw<D>(data: D): {
        type: "raw";
        data: D;
    };
    button<D>(...data: D[]): {
        type: "button";
        data: D[];
    };
    markdown<D>(data: D): {
        type: "markdown";
        data: D;
    };
    image<F extends FileInput>(file: F, name?: string): {
        type: "image";
        file: F;
        name: string | undefined;
    };
    at<Q extends ID>(qq: Q, name?: string): {
        type: "at";
        qq: Q;
        name: string | undefined;
    };
    record<F extends FileInput>(file: F, name?: string): {
        type: "record";
        file: F;
        name: string | undefined;
    };
    video<F extends FileInput>(file: F, name?: string): {
        type: "video";
        file: F;
        name: string | undefined;
    };
    file<F extends FileInput>(file: F, name?: string): {
        type: "file";
        file: F;
        name: string | undefined;
    };
    reply<I extends ID | ID[]>(id: I, text?: string, qq?: ID, time?: number, seq?: number): {
        type: "reply";
        id: I;
        text: string | undefined;
        qq: ID | undefined;
        time: number | undefined;
        seq: number | undefined;
    };
};
declare const segment: typeof baseSegment & SegmentExtensions & {
    custom<Tag extends string>(type: Tag): {
        type: Tag;
    };
};
export { segment };
