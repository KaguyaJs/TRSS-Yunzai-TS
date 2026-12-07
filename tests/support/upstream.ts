import { execFileSync } from "node:child_process"
import path from "node:path"

const cwd = path.resolve(import.meta.dirname, "../..")
const revision = "d94cb7f884b13206649b48701b1a9a5d47a2e2f4"

export const upstreamFiles = execFileSync("git", ["ls-tree", "-rz", "--name-only", revision], { cwd, encoding: "utf8" }).split("\0").filter(Boolean)
export const upstreamModules = upstreamFiles.filter(file => file.endsWith(".js") && (file === "app.js" || file.includes("/")))

export function readUpstream(file: string) {
  return execFileSync("git", ["show", `${revision}:${file}`], { cwd })
}
