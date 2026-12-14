from collections import OrderedDict
from dataclasses import dataclass, field
from threading import RLock
import time


SESSION_TTL_SECONDS = 10 * 60
MAX_ACTIVE_SESSIONS = 100
MAX_TOTAL_MEMORY_BYTES = 256 * 1024 * 1024
MAX_RENDERS_PER_SESSION = 8
MAX_RENDER_BYTES = 25 * 1024 * 1024


class SessionStoreFullError(Exception):
    """Raised when the in-memory session store has reached its limits."""


@dataclass(frozen=True)
class StoredImage:
    data: bytes
    mime_type: str
    extension: str


@dataclass(frozen=True)
class StoredRender:
    data: bytes
    mime_type: str
    file_name: str


@dataclass
class SessionData:
    session_id: str
    workflow: dict
    inputs: dict[str, StoredImage]
    created_at: float = field(default_factory=time.monotonic)
    last_used_at: float = field(default_factory=time.monotonic)
    renders: OrderedDict[str, dict[str, StoredRender]] = field(default_factory=OrderedDict)

    @property
    def memory_bytes(self) -> int:
        input_bytes = sum(len(image.data) for image in self.inputs.values())
        render_bytes = sum(
            len(stored_file.data)
            for render in self.renders.values()
            for stored_file in render.values()
        )
        return input_bytes + render_bytes


class SessionStore:
    """Process-local store for temporary image processing sessions."""

    def __init__(self) -> None:
        self._sessions: dict[str, SessionData] = {}
        self._lock = RLock()

    def _remove_expired(self, now: float) -> None:
        expired_ids = [
            session_id
            for session_id, session in self._sessions.items()
            if now - session.last_used_at >= SESSION_TTL_SECONDS
        ]
        for session_id in expired_ids:
            del self._sessions[session_id]

    def _memory_bytes(self) -> int:
        return sum(session.memory_bytes for session in self._sessions.values())

    def create(self, session: SessionData) -> None:
        now = time.monotonic()
        with self._lock:
            self._remove_expired(now)
            if len(self._sessions) >= MAX_ACTIVE_SESSIONS:
                raise SessionStoreFullError("Too many active sessions")
            if self._memory_bytes() + session.memory_bytes > MAX_TOTAL_MEMORY_BYTES:
                raise SessionStoreFullError("Session memory capacity has been reached")
            session.last_used_at = now
            self._sessions[session.session_id] = session

    def get(self, session_id: str) -> SessionData | None:
        now = time.monotonic()
        with self._lock:
            self._remove_expired(now)
            session = self._sessions.get(session_id)
            if session is not None:
                session.last_used_at = now
            return session

    def add_render(
        self,
        session_id: str,
        render_id: str,
        files: dict[str, StoredRender],
    ) -> None:
        now = time.monotonic()
        render_size = sum(len(stored_file.data) for stored_file in files.values())
        if render_size > MAX_RENDER_BYTES:
            raise SessionStoreFullError("Render files exceed 25 MiB")

        with self._lock:
            self._remove_expired(now)
            session = self._sessions.get(session_id)
            if session is None:
                raise KeyError(session_id)

            while len(session.renders) >= MAX_RENDERS_PER_SESSION:
                session.renders.popitem(last=False)
            while (
                self._memory_bytes() + render_size > MAX_TOTAL_MEMORY_BYTES
                and session.renders
            ):
                session.renders.popitem(last=False)
            if self._memory_bytes() + render_size > MAX_TOTAL_MEMORY_BYTES:
                raise SessionStoreFullError("Session memory capacity has been reached")

            session.renders[render_id] = files
            session.last_used_at = now

    def get_render_file(
        self,
        session_id: str,
        render_id: str,
        file_id: str,
    ) -> StoredRender | None:
        session = self.get(session_id)
        if session is None:
            return None
        with self._lock:
            render = session.renders.get(render_id)
            if render is None:
                return None
            return render.get(file_id)

    def delete(self, session_id: str) -> bool:
        with self._lock:
            return self._sessions.pop(session_id, None) is not None


session_store = SessionStore()
