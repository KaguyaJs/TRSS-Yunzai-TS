import type { CustomSegment, FileInput, ID, SegmentExtensions } from "../../types/core.ts"
import { pathToFileURL } from "node:url"

const baseSegment = {
  custom<Tag extends string, Data extends object>(type: Tag, data: Data): CustomSegment<Tag, Data> {
    return { type, ...data } as CustomSegment<Tag, Data>
  },
  raw<D>(data: D) {
    return { type: "raw" as const, data }
  },
  button<D>(...data: D[]) {
    return { type: "button" as const, data }
  },
  markdown<D>(data: D) {
    return { type: "markdown" as const, data }
  },
  image<F extends FileInput>(file: F, name?: string) {
    return { type: "image" as const, file, name }
  },
  at<Q extends ID>(qq: Q, name?: string) {
    return { type: "at" as const, qq, name }
  },
  record<F extends FileInput>(file: F, name?: string) {
    return { type: "record" as const, file, name }
  },
  video<F extends FileInput>(file: F, name?: string) {
    return { type: "video" as const, file, name }
  },
  file<F extends FileInput>(file: F, name?: string) {
    return { type: "file" as const, file, name }
  },
  reply<I extends ID | ID[]>(id: I, text?: string, qq?: ID, time?: number, seq?: number) {
    return { type: "reply" as const, id, text, qq, time, seq }
  },
}

const segment = baseSegment as typeof baseSegment & SegmentExtensions & { custom<Tag extends string>(type: Tag): { type: Tag } }
try {
  const { segment: icqq_segment } = await import(
    pathToFileURL(`${process.cwd()}/plugins/ICQQ-Plugin/node_modules/icqq/lib/message/elements.js`).href
  )
  const { deprecate } = await import("node:util")
  const extensions: Record<string, unknown> = baseSegment
  for (const i in icqq_segment)
    if (!extensions[i]) extensions[i] = deprecate(icqq_segment[i], `segment.${i} 仅在 icqq 上可用`)
} catch {}

export { segment }
