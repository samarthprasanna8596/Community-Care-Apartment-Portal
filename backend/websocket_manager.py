import json
import asyncio
from typing import List, Dict, Any
from starlette.websockets import WebSocket

class ConnectionManager:
    def __init__(self):
        # Store active websockets: { "managers": set(WebSocket), "residents": { user_id: set(WebSocket) } }
        self.managers: set[WebSocket] = set()
        self.residents: Dict[int, set[WebSocket]] = {}
        self.anonymous: set[WebSocket] = set()

    async def connect(self, websocket: WebSocket, role: str = "anonymous", user_id: int = None):
        await websocket.accept()
        if role == "manager":
            self.managers.add(websocket)
        elif role == "resident" and user_id:
            if user_id not in self.residents:
                self.residents[user_id] = set()
            self.residents[user_id].add(websocket)
        else:
            self.anonymous.add(websocket)

    def disconnect(self, websocket: WebSocket, role: str = "anonymous", user_id: int = None):
        if role == "manager" and websocket in self.managers:
            self.managers.remove(websocket)
        elif role == "resident" and user_id and user_id in self.residents:
            self.residents[user_id].discard(websocket)
            if not self.residents[user_id]:
                del self.residents[user_id]
        if websocket in self.anonymous:
            self.anonymous.discard(websocket)

    async def broadcast_to_managers(self, data: dict):
        dead_sockets = set()
        msg_str = json.dumps(data)
        for ws in self.managers:
            try:
                await ws.send_text(msg_str)
            except Exception:
                dead_sockets.add(ws)
        for dead in dead_sockets:
            self.managers.discard(dead)

    async def broadcast_to_user(self, user_id: int, data: dict):
        if user_id not in self.residents:
            return
        dead_sockets = set()
        msg_str = json.dumps(data)
        for ws in self.residents[user_id]:
            try:
                await ws.send_text(msg_str)
            except Exception:
                dead_sockets.add(ws)
        for dead in dead_sockets:
            self.residents[user_id].discard(dead)

    async def broadcast_all(self, data: dict):
        msg_str = json.dumps(data)
        all_sockets = list(self.managers) + list(self.anonymous)
        for u_sockets in self.residents.values():
            all_sockets.extend(list(u_sockets))
        
        for ws in all_sockets:
            try:
                await ws.send_text(msg_str)
            except Exception:
                pass

manager = ConnectionManager()

