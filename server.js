import http from "http";
import { WebSocketServer } from "ws";
import { randomUUID } from "crypto";

const server = http.createServer();
const wss = new WebSocketServer({ server });

let rooms = {}; // { roomName: { users: [], messages: [] } }

wss.on("connection", (ws) => {
  let currentUser = null;
  let currentRoom = null;

  ws.on("message", (msg) => {
    try {
      const data = JSON.parse(msg.toString());

      if (data.type === "join") {
        const userId = randomUUID();
        currentUser = { id: userId, nickname: data.nickname || "Ẩn danh" };
        currentRoom = data.room || "general";

        if (!rooms[currentRoom]) {
          rooms[currentRoom] = { users: [], messages: [] };
        }
        rooms[currentRoom].users.push(currentUser);

        // gửi lại danh sách người + tin nhắn cũ
        ws.send(
          JSON.stringify({
            type: "joined",
            userId,
            users: rooms[currentRoom].users,
            messages: rooms[currentRoom].messages,
          })
        );

        // báo cho người khác
        broadcast(currentRoom, {
          type: "presence",
          action: "join",
          user: currentUser,
        });
      }

      if (data.type === "message" && currentUser && currentRoom) {
        const message = {
          id: randomUUID(),
          nickname: currentUser.nickname,
          text: data.text,
          ts: Date.now(),
        };
        rooms[currentRoom].messages.push(message);
        broadcast(currentRoom, { type: "message", message });
      }

      if (data.type === "typing" && currentUser && currentRoom) {
        broadcast(currentRoom, {
          type: "typing",
          userId: currentUser.id,
          isTyping: data.isTyping,
        });
      }
    } catch (e) {
      console.error("Invalid message", e);
    }
  });

  ws.on("close", () => {
    if (currentUser && currentRoom && rooms[currentRoom]) {
      rooms[currentRoom].users = rooms[currentRoom].users.filter(
        (u) => u.id !== currentUser.id
      );
      broadcast(currentRoom, {
        type: "presence",
        action: "leave",
        user: currentUser,
      });
    }
  });
});

function broadcast(room, msg) {
  wss.clients.forEach((client) => {
    if (client.readyState === 1) {
      client.send(JSON.stringify(msg));
    }
  });
}

server.listen(3001, () => {
  console.log("WebSocket server chạy tại ws://localhost:3001");
});
