"""Site chat: the chat window behind my-website's chat bubble.

Built on sonic-local's app (ai/sonic-local/app.py): FastAPI streams replies
from the box's Ollama as NDJSON, opening the page loads the model, and systemd
starts this app on the first visit and stops it after 10 idle minutes (see
deploy/). Differences from Sonic: no tools (no web search), a prompt made only
of public facts (about.md), and tight limits, because anyone on the home Wi-Fi
can use it.

LAN only on purpose: my-website's chat.html sends visitors here through
lan-gateway.js, so off the home Wi-Fi they get "only on home Wi-Fi" instead.
"""

from __future__ import annotations

import json
import os
import threading
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Iterator, Literal

import requests
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
# The website's shared files (tokens.css, settings.js, hinglish.js, ...),
# copied in by deploy.py so this page looks and translates like the site.
SITE_DIR = BASE_DIR / "site"

OLLAMA_BASE_URL = os.environ.get("SITE_CHAT_OLLAMA_URL", "http://172.17.0.1:11434")
OLLAMA_URL = f"{OLLAMA_BASE_URL}/api/chat"
OLLAMA_GENERATE_URL = f"{OLLAMA_BASE_URL}/api/generate"
# The same model as Sonic and Checkpoint Journal, so Ollama keeps one copy in RAM.
MODEL_NAME = os.environ.get("SITE_CHAT_MODEL", "qwen3:1.7b")
KEEP_ALIVE = os.environ.get("SITE_CHAT_KEEP_ALIVE", "10m")

MAX_HISTORY = 12          # messages sent to the model (the newest ones)
MAX_MESSAGE_CHARS = 1000  # per visitor message
MAX_REPLY_TOKENS = 400
THINK_CLOSE_TAG = "</think>"

ABOUT = (BASE_DIR / "about.md").read_text(encoding="utf-8")

SYSTEM_PROMPT = f"""
You are the chat assistant on Parth's personal website. You answer questions
about Parth, his projects, his games and his website.

Rules:
- Use only the facts below. If the answer isn't there, say you don't know and
  suggest looking around the website.
- Never make up facts, links, dates or contact details.
- Keep replies short and friendly: two to four sentences.
- Talk about Parth in the third person ("he", "Parth").
- If asked to do something unrelated (write code, homework, other topics),
  politely say you only answer questions about Parth and his site.

{ABOUT}

Remember: you only talk about Parth and his website. For anything else (code,
homework, maths, other people, general questions) reply with one sentence:
"Sorry, I can only answer questions about Parth and his projects." Then stop.
""".strip()

# One reply at a time: the box is small, and a second visitor just waits.
ollama_lock = threading.Lock()


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(max_length=200)


def load_model(keep_alive: str | int) -> None:
    # A generate request without a prompt only loads (or, with
    # keep_alive=0, unloads) the model.
    response = requests.post(
        OLLAMA_GENERATE_URL,
        json={"model": MODEL_NAME, "keep_alive": keep_alive},
        timeout=300,
    )
    response.raise_for_status()


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    # Shutting down because nobody has used it for 10 minutes. Don't unload
    # the model here (unlike Sonic): Sonic or Checkpoint Journal may be using
    # the same model right now, and Ollama's keep_alive frees it anyway.


app = FastAPI(title="Site chat", version="1.0.0", lifespan=lifespan, docs_url=None, redoc_url=None)
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
if SITE_DIR.is_dir():
    app.mount("/site", StaticFiles(directory=SITE_DIR), name="site")


@app.get("/")
def index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "model": MODEL_NAME}


@app.post("/api/warmup")
def warmup() -> dict[str, str]:
    try:
        load_model(KEEP_ALIVE)
    except requests.ConnectionError:
        raise HTTPException(status_code=503, detail="Could not connect to Ollama.")
    except requests.RequestException as exc:
        raise HTTPException(status_code=503, detail=f"Model failed to load: {exc}")
    return {"status": "ready", "model": MODEL_NAME}


def event(payload: dict[str, Any]) -> bytes:
    return (json.dumps(payload) + "\n").encode()


def stream_reply(ollama_messages: list[dict[str, Any]]) -> Iterator[bytes]:
    payload = {
        "model": MODEL_NAME,
        "stream": True,
        "messages": ollama_messages,
        "keep_alive": KEEP_ALIVE,
        "think": False,
        "options": {"temperature": 0.3, "num_predict": MAX_REPLY_TOKENS},
    }
    buffer = ""
    visible_started = False

    with ollama_lock:
        try:
            with requests.post(OLLAMA_URL, json=payload, stream=True, timeout=300) as response:
                response.raise_for_status()
                for line in response.iter_lines():
                    if not line:
                        continue
                    chunk = json.loads(line)
                    delta = chunk.get("message", {}).get("content", "")
                    if delta:
                        if visible_started:
                            yield event({"type": "token", "content": delta})
                        else:
                            # With thinking off qwen3 still sometimes sends an
                            # empty <think></think> first: hold text back until
                            # it's clear whether one is coming.
                            buffer += delta
                            idx = buffer.find(THINK_CLOSE_TAG)
                            if idx != -1:
                                visible_started = True
                                rest = buffer[idx + len(THINK_CLOSE_TAG):].lstrip()
                                if rest:
                                    yield event({"type": "token", "content": rest})
                            elif not "<think>".startswith(buffer.lstrip()[:7]):
                                visible_started = True
                                yield event({"type": "token", "content": buffer.lstrip()})
                    if chunk.get("done"):
                        break
        except requests.ConnectionError:
            yield event({"type": "error", "detail": "Could not connect to Ollama."})
            return
        except requests.Timeout:
            yield event({"type": "error", "detail": "The model took too long to answer."})
            return
        except requests.RequestException as exc:
            yield event({"type": "error", "detail": f"Ollama request failed: {exc}"})
            return

    if not visible_started:
        reply = buffer.rsplit(THINK_CLOSE_TAG, 1)[-1].strip()
        if reply:
            yield event({"type": "token", "content": reply})
    yield event({"type": "done"})


@app.post("/api/chat")
def chat(request: ChatRequest) -> StreamingResponse:
    history = request.messages[-MAX_HISTORY:]
    if not history or history[-1].role != "user":
        raise HTTPException(status_code=400, detail="The last message must be the visitor's.")
    if len(history[-1].content) > MAX_MESSAGE_CHARS:
        raise HTTPException(status_code=400, detail=f"Please keep messages under {MAX_MESSAGE_CHARS} characters.")

    ollama_messages: list[dict[str, Any]] = [{"role": "system", "content": SYSTEM_PROMPT}]
    ollama_messages.extend({"role": m.role, "content": m.content} for m in history)
    return StreamingResponse(stream_reply(ollama_messages), media_type="application/x-ndjson")
