import assert from "node:assert/strict"
import net from "node:net"

const listen = net.Server.prototype.listen
net.Server.prototype.listen = function (port, ...args) {
  assert.equal(port, 0)
  return listen.call(this, port, "127.0.0.1", ...args)
}
