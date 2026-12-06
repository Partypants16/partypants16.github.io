# Site chat

The chat bubble in the bottom-right corner of the website. It answers questions
about Parth, his games and his projects, using a small AI on the home server.
**It only works on home Wi-Fi.**

## How it fits together

```
any page ── chat bubble (topbar.js) ── click ──► side window: chat.html (on the website, HTTPS)
                                                    └─ lan-gateway.js ──► http://192.168.212.60:8115/  (the box, LAN)
                                                                            │ same address, so the page can talk to it
                                                                            ▼
                                                     this app (FastAPI) ──► Ollama qwen3:1.7b
```

- The website is HTTPS and the box is plain HTTP, so a website page can't send
  messages to the box itself (browsers block it). It can *go* there, though, as
  the Claude page's gateway does. So the bubble opens `chat.html` in its own
  window, docked to the right edge of the screen at full height (420 px wide)
  like a side panel, so the site stays visible beside it; on a phone it's a new
  tab. It goes straight to the chat on the box. (An in-page drawer would need
  the box on HTTPS too, e.g. a DuckDNS name + certificate: an HTTP iframe inside
  an HTTPS page is blocked as well. Considered and not chosen, 2026-12-06.) Off the home Wi-Fi the
  address doesn't answer, and after 3 seconds `chat.html` says the chat only
  works on home Wi-Fi.
- Nothing is exposed to the internet: no port forward, no Funnel.
- On the box's own pages (`:8120`) the bubble opens the chat directly.
- A page opts out with `<body data-no-chat>`. The Wallpaper page, the 3D Scan
  Viewer and Avatar Lab are left alone (`NO_CHAT` in `topbar.js`).

## The app (built from sonic-local)

Built from Sonic (`ai/sonic-local/`): the same FastAPI streaming of Ollama replies
as NDJSON, the same warm-up when the page opens, and the same systemd setup
that starts it on the first visit and stops it after 10 idle minutes. The changes:

| | Sonic | Site chat |
|---|---|---|
| Tools | web search | none |
| Prompt | general assistant | only `about.md` (public facts from the website) |
| Limits | 10,000 chars | last 12 messages, 1,000 chars per question, 400-token answers, one answer at a time |
| On shutdown | unloads the model | leaves it (Sonic and Checkpoint Journal share the same model) |
| systemd | system units (sudo) | **user** units (no sudo; the box has linger on) |
| Page | its own look | the website's tokens, theme, skins and Hinglish (copied into `site/` at deploy) |

Files: `app.py` (server), `about.md` (everything it knows), `static/` (the
chat page: `index.html`, `chat.js`, `chat.css`, marked + DOMPurify in `vendor/`),
`deploy/` (the three user units), `deploy.py`.

## Changing what it knows

Edit `about.md` and deploy. Only put in what is already public on the website:
never the profile docs, work, Claire, family details or addresses. Keep it short
and plain, one fact per line, because a 1.7B model copies whatever is there.

## Deploy

From `my-website/`, on any machine (on the box it copies locally; elsewhere it
uses the SSH key, alias `parthbox`):

```
python tools/site-chat/deploy.py           # copy, venv (first time), units, restart, health check
python tools/site-chat/deploy.py --check   # just ask it if it answers
```

Deploy again after changing `hinglish.js`, `settings.js` or `tokens.css` too:
the chat page uses copies of them.

On the box:

```
systemctl --user status site-chat.socket site-chat-proxy site-chat-app
journalctl --user -u site-chat-app -f
systemctl --user disable --now site-chat.socket   # turn it off
```

## Known limits

- **Small model.** Replies take about 6–15 s once loaded; the first after a
  quiet spell takes up to a minute while the model loads (the box is short on
  RAM). It sometimes repeats itself or adds a small wrong detail, and it will
  still write code if pushed, despite the prompt. LAN only, so that's harmless.
- **Can't tell "away from home" from "box off".** Both look like no answer;
  `chat.html` says so.
- **The box's firewall** (ufw) is active, and its rules need root to read. The
  chat answered on the box itself; check once from a phone on the home Wi-Fi.
  If it doesn't open, Parth runs `sudo ufw allow 8115/tcp`.
- The conversation is kept in the browser (localStorage `site-chat` on the box's
  address), never on the server.
