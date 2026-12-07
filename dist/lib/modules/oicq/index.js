var __rewriteRelativeImportExtension = (this && this.__rewriteRelativeImportExtension) || function (path, preserveJsx) {
    if (typeof path === "string" && /^\.\.?\//.test(path)) {
        return path.replace(/\.(tsx)$|((?:\.d)?)((?:\.[^./]+?)?)\.([cm]?)ts$/i, function (m, tsx, d, ext, cm) {
            return tsx ? preserveJsx ? ".jsx" : ".js" : d && (!ext || !cm) ? m : (d + ext + "." + cm.toLowerCase() + "js");
        });
    }
    return path;
};
import { pathToFileURL } from "node:url";
const baseSegment = {
    custom(type, data) {
        return { type, ...data };
    },
    raw(data) {
        return { type: "raw", data };
    },
    button(...data) {
        return { type: "button", data };
    },
    markdown(data) {
        return { type: "markdown", data };
    },
    image(file, name) {
        return { type: "image", file, name };
    },
    at(qq, name) {
        return { type: "at", qq, name };
    },
    record(file, name) {
        return { type: "record", file, name };
    },
    video(file, name) {
        return { type: "video", file, name };
    },
    file(file, name) {
        return { type: "file", file, name };
    },
    reply(id, text, qq, time, seq) {
        return { type: "reply", id, text, qq, time, seq };
    },
};
const segment = baseSegment;
try {
    const { segment: icqq_segment } = await import(__rewriteRelativeImportExtension(pathToFileURL(`${process.cwd()}/plugins/ICQQ-Plugin/node_modules/icqq/lib/message/elements.js`).href));
    const { deprecate } = await import("node:util");
    const extensions = baseSegment;
    for (const i in icqq_segment)
        if (!extensions[i])
            extensions[i] = deprecate(icqq_segment[i], `segment.${i} 仅在 icqq 上可用`);
}
catch { }
export { segment };
