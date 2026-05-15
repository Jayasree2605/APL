from fastapi import WebSocket
from typing import Dict, List
import json


class ConnectionManager:
    def __init__(self):
        # match_id -> list of connected websockets
        self.active_connections: Dict[int, List[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, match_id: int):
        await websocket.accept()
        if match_id not in self.active_connections:
            self.active_connections[match_id] = []
        self.active_connections[match_id].append(websocket)

    def disconnect(self, websocket: WebSocket, match_id: int):
        if match_id in self.active_connections:
            self.active_connections[match_id].discard(websocket) if hasattr(
                self.active_connections[match_id], 'discard'
            ) else None
            try:
                self.active_connections[match_id].remove(websocket)
            except ValueError:
                pass

    async def broadcast_to_match(self, match_id: int, event: dict):
        connections = self.active_connections.get(match_id, [])
        dead = []
        for ws in connections:
            try:
                await ws.send_text(json.dumps(event))
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws, match_id)

    def connection_count(self, match_id: int) -> int:
        return len(self.active_connections.get(match_id, []))


manager = ConnectionManager()
