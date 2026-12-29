import http from 'node:http'; import { WebSocketServer } from 'ws'; import make from './rooms.cjs';
/* The door to the rooms: a WebSocket for every player. */
const rooms = make(), server = http.createServer((q, s) => { s.setHeader('access-control-allow-origin', '*'); s.setHeader('content-type', 'application/json'); s.end(JSON.stringify({ ok: true, rooms: rooms.size() })); });
new WebSocketServer({ server, maxPayload: 8192 }).on('connection', ws => { const c = rooms.connect(t => { if (ws.readyState === 1 && ws.bufferedAmount < 262144) ws.send(t); }, () => ws.close()); ws.on('message', d => c.msg(String(d))); ws.on('close', () => c.gone()); ws.on('error', () => 0); });
if (process.env.ROOMS_PORT) server.listen(process.env.ROOMS_PORT, () => console.log('rooms on port', process.env.ROOMS_PORT));
export default server;
