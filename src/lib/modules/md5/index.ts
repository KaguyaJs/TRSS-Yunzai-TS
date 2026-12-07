import { createHash } from "node:crypto"
import type { BinaryLike } from "node:crypto"
export default function md5(data: BinaryLike) {
  return createHash("md5").update(data).digest("hex")
}
