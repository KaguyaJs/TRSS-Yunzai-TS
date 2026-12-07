import net from "node:net"
import { once } from "node:events"
import type { AddressInfo } from "node:net"

function request(buffer: string): { args: string[]; end: number } | undefined {
  const header = /^\*(\d+)\r\n/.exec(buffer)
  if (!header) return
  let offset = header[0].length
  const args: string[] = []
  while (args.length < Number(header[1])) {
    const size = /^\$(\d+)\r\n/.exec(buffer.slice(offset))
    if (!size) return
    const start = offset + size[0].length
    offset = start + Number(size[1]) + 2
    if (offset > buffer.length) return
    args.push(buffer.slice(start, offset - 2))
  }
  return { args, end: offset }
}

export async function mockRedis() {
  const commands: string[][] = []
  const sockets = new Set<net.Socket>()
  const server = net.createServer(socket => {
    sockets.add(socket)
    socket.on("error", (error: NodeJS.ErrnoException) => { if (error.code !== "ECONNRESET") server.emit("error", error) })
    socket.on("close", () => sockets.delete(socket))
    let buffer = ""
    let queued: number | undefined
    socket.on("data", chunk => {
      buffer += chunk.toString("latin1")
      for (let packet; (packet = request(buffer));) {
        buffer = buffer.slice(packet.end)
        const args = packet.args
        commands.push(args)
        const verb = args[0]?.toUpperCase()
        if (verb === "MULTI") { queued = 0; socket.write("+OK\r\n") }
        else if (verb === "EXEC") { socket.write(`*${queued}\r\n${":1\r\n".repeat(queued ?? 0)}`); queued = undefined }
        else if (queued !== undefined) { queued++; socket.write("+QUEUED\r\n") }
        else if (verb === "PING") socket.write(args[1] ? `$${args[1].length}\r\n${args[1]}\r\n` : "+PONG\r\n")
        else if (verb === "GET") socket.write("$-1\r\n")
        else if (["CLIENT", "SELECT", "SET", "QUIT"].includes(verb ?? "")) socket.write("+OK\r\n")
        else socket.write(`-ERR unsupported fixture command ${verb}\r\n`)
      }
    })
  })
  server.listen(0, "127.0.0.1")
  await once(server, "listening")
  return { commands, port: (server.address() as AddressInfo).port, async close() {
    for (const socket of sockets) socket.destroy()
    await new Promise<void>(resolve => server.close(() => resolve()))
  } }
}
