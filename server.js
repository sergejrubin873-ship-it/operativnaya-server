const http = require("http");
const WebSocket = require("ws");

const PORT = process.env.PORT || 3000;

const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("OK — ОПЕРАТИВНАЯ НА СВО online server is running");
});

const wss = new WebSocket.Server({ server });
let nextId = 1;
const players = new Map();

function broadcast(data, exceptWs) {
  const raw = JSON.stringify(data);
  wss.clients.forEach(client => {
    if (client !== exceptWs && client.readyState === WebSocket.OPEN) {
      client.send(raw);
    }
  });
}

wss.on("connection", ws => {
  const id = String(nextId++);
  const initialPlayer = {
    id,
    x: 0,
    z: 40,
    yaw: 0,
    spd: 0,
    veh: "gazelle",
    cargo: false,
    passengers: false
  };
  players.set(id, initialPlayer);

  ws.send(JSON.stringify({
    type: "welcome",
    id,
    players: Array.from(players.values())
  }));

  broadcast({ type: "state", player: initialPlayer }, ws);

  ws.on("message", rawMsg => {
    let msg = null;
    try { msg = JSON.parse(rawMsg.toString()); } catch (_) { return; }
    if (!msg || msg.type !== "state") return;

    const p = players.get(id);
    if (!p) return;

    if (typeof msg.x === "number" && Number.isFinite(msg.x)) p.x = Math.max(-420, Math.min(420, msg.x));
    if (typeof msg.z === "number" && Number.isFinite(msg.z)) p.z = Math.max(-420, Math.min(420, msg.z));
    if (typeof msg.yaw === "number" && Number.isFinite(msg.yaw)) p.yaw = msg.yaw;
    if (typeof msg.spd === "number" && Number.isFinite(msg.spd)) p.spd = msg.spd;
    if (msg.veh === "bus" || msg.veh === "gazelle") p.veh = msg.veh;
    if (typeof msg.cargo === "boolean") p.cargo = msg.cargo;
    if (typeof msg.passengers === "boolean") p.passengers = msg.passengers;

    broadcast({ type: "state", player: p }, ws);
  });

  ws.on("close", () => {
    players.delete(id);
    broadcast({ type: "leave", id }, ws);
  });
});

server.listen(PORT, () => {
  console.log("Server listening on port", PORT);
});
