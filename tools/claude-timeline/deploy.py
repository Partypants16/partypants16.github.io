"""Build the Claude page and put it live on the remote box (http://192.168.212.60:8120, LAN only).

usage (from my-website/):  python tools/claude-timeline/deploy.py [--no-build]

Logs in with the SSH key (alias parthbox, OpenSSH). With REMOTE_BOX_PW set it uses PuTTY (plink/pscp)
and that password instead; with neither, it asks. The password is never stored here.

What it does: build.py -> zip dist/ -> upload it with Caddyfile, docker-compose.yml and
update_site.py to ~/claude-timeline/ -> update_site.py swaps the site in place ->
docker compose up (recreated, so a changed Caddyfile is picked up too) -> checks the page
and data.json answer, and that data.json is the one just built; the same for the ChatGPT
page (chatgpt.html + chatgpt-data.json, compared byte for byte) and the Encyclopedia.
Before building, it takes a new Eunomia snapshot if the last one is over a day old.
dist/ holds the full session logs, so it only ever goes to this private box.

The Encyclopedia's Coles Confluence section (encyclopedia/confluence/, from confluence.py) can
grow to tens of thousands of pages, so it's only sent when it changed: if the box's
encyclopedia/confluence/build-hash.txt matches this build's, the section is left out of the zip
and update_site.py keeps the copy already on the box.
"""
import getpass, json, os, subprocess, sys, tempfile, time, urllib.request, zipfile

HOST = "parth@192.168.212.60"
REMOTE_DIR = "/home/parth/claude-timeline"
URL = "http://192.168.212.60:8120/"
PUTTY = r"C:\Program Files\PuTTY"
HERE = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(HERE, "dist")

# The Eunomia page's snapshot (made on this laptop): take a new one when it's more than a day old
# (Parth, 2026-11-01). If Eunomia is down the deploy goes on with the old one, which the page dates.
SNAPSHOT = os.path.join(HERE, ".cache", "eunomia.json")
EUNOMIA = os.path.join(HERE, "..", "..", "..", "..", "_workspace", "eunomia", "scripts", "eunomia.py")
SNAPSHOT_MAX_AGE = 24 * 3600


def refresh_snapshot():
    if not os.path.isfile(EUNOMIA):
        return
    age = time.time() - os.path.getmtime(SNAPSHOT) if os.path.isfile(SNAPSHOT) else None
    if age is not None and age <= SNAPSHOT_MAX_AGE:
        print("Eunomia snapshot is %.1f hours old, kept" % (age / 3600))
        return
    print("Eunomia snapshot is", "missing" if age is None else "%.1f hours old" % (age / 3600), "- taking a new one")
    if not subprocess.run([sys.executable, EUNOMIA, "snapshot"]).returncode:
        return
    if os.path.isfile(SNAPSHOT):
        print("WARNING: Eunomia snapshot failed (is Eunomia running?); deploying the last one")
        return
    # No snapshot on this machine (.cache/ is git-ignored, so LEGION or a fresh clone has none) and none
    # could be taken: carry over the one the box serves now, so the deploy never blanks the Eunomia page
    # (it did on 2026-12-06, from the box's clone).
    try:
        with urllib.request.urlopen(urllib.request.Request(URL + "eunomia-data.json", headers={"Accept-Encoding": "identity"}),
                                    timeout=15) as response:
            live = json.loads(response.read())
        os.makedirs(os.path.dirname(SNAPSHOT), exist_ok=True)
        with open(SNAPSHOT, "w", encoding="utf-8") as f:
            json.dump(live, f, ensure_ascii=False)
        os.utime(SNAPSHOT, (0, 0))   # dated as old, so the next deploy tries a fresh one first
        print("WARNING: Eunomia snapshot failed; carried over the box's current one (%s)" % live.get("generated_at"))
    except (OSError, ValueError) as e:
        print("WARNING: Eunomia snapshot failed and the box has none to carry over (%s): the Eunomia page will be empty" % e)


if "--no-build" not in sys.argv:
    refresh_snapshot()
    subprocess.run([sys.executable, os.path.join(HERE, "build.py")], check=True)

# Since 2026-12-05: with REMOTE_BOX_PW unset, log in with the hub's SSH key (alias parthbox in ~/.ssh/config,
# OpenSSH). With it set, PuTTY and the password as before. No key and no password: ask for the password.
KEY_HOST = "parthbox"
SSH_OPTS = ["-o", "BatchMode=yes", "-o", "ConnectTimeout=15"]
password = os.environ.get("REMOTE_BOX_PW")
if not password and subprocess.run(["ssh", *SSH_OPTS, KEY_HOST, "true"], stdin=subprocess.DEVNULL,
                                   capture_output=True).returncode != 0:
    password = getpass.getpass("Password for %s: " % HOST)


def ssh(command):
    print("box>", command)
    argv = ([os.path.join(PUTTY, "plink.exe"), "-ssh", "-batch", "-pw", password, HOST, command] if password
            else ["ssh", *SSH_OPTS, KEY_HOST, command])
    subprocess.run(argv, check=True, stdin=subprocess.DEVNULL)


def upload(paths):
    argv = ([os.path.join(PUTTY, "pscp.exe"), "-batch", "-q", "-pw", password, *paths, HOST + ":" + REMOTE_DIR + "/"]
            if password else ["scp", "-q", *SSH_OPTS, *paths, KEY_HOST + ":" + REMOTE_DIR + "/"])
    subprocess.run(argv, check=True, stdin=subprocess.DEVNULL)


CONFLUENCE = "encyclopedia/confluence"


def confluence_hash(read):
    try:
        return read().strip()
    except OSError:
        return ""


local_hash = confluence_hash(lambda: open(os.path.join(DIST, *CONFLUENCE.split("/"), "build-hash.txt"), encoding="utf-8").read())
box_hash = confluence_hash(lambda: urllib.request.urlopen(URL + CONFLUENCE + "/build-hash.txt", timeout=10).read().decode())
keep_confluence = bool(local_hash) and local_hash == box_hash

archive = os.path.join(tempfile.gettempdir(), "claude-site.zip")
count = 0
with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as z:
    for folder, _, names in os.walk(DIST):
        for name in names:
            path = os.path.join(folder, name)
            rel = os.path.relpath(path, DIST).replace(os.sep, "/")
            if keep_confluence and rel.startswith(CONFLUENCE + "/"):
                continue
            z.write(path, rel)
            count += 1
print("zipped", count, "files from dist/" + (" (Confluence unchanged, kept on the box)" if keep_confluence else ""))

ssh("mkdir -p " + REMOTE_DIR + "/site")
upload([os.path.join(HERE, n) for n in ("Caddyfile", "docker-compose.yml", "update_site.py")] + [archive])
os.remove(archive)
ssh("python3 %s/update_site.py %s/claude-site.zip%s" % (REMOTE_DIR, REMOTE_DIR, " --keep " + CONFLUENCE if keep_confluence else ""))
ssh("docker compose -f %s/docker-compose.yml up -d --force-recreate" % REMOTE_DIR)

expected = os.path.getsize(os.path.join(DIST, "data.json"))
for attempt in range(10):  # Caddy takes a moment to start after the recreate
    try:
        with urllib.request.urlopen(URL, timeout=15) as response:
            page = response.status
        request = urllib.request.Request(URL + "data.json", headers={"Accept-Encoding": "identity"})
        with urllib.request.urlopen(request, timeout=15) as response:
            size = len(response.read())
        if size != expected:
            sys.exit("data.json on the box is %d bytes, expected %d" % (size, expected))
        print("live:", URL, page, "· data.json", size, "bytes, matches the build")
        # The ChatGPT page: it answers, and its own data file is this build's (same bytes and sessions).
        with urllib.request.urlopen(URL + "chatgpt.html", timeout=15) as response:
            chat_page = response.status
        request = urllib.request.Request(URL + "chatgpt-data.json", headers={"Accept-Encoding": "identity"})
        with urllib.request.urlopen(request, timeout=15) as response:
            live = response.read()
        with open(os.path.join(DIST, "chatgpt-data.json"), "rb") as built:
            local = built.read()
        if live != local:
            sys.exit("chatgpt-data.json on the box (%d bytes) isn't the one just built (%d bytes)" % (len(live), len(local)))
        print("live:", URL + "chatgpt.html", chat_page, "· chatgpt-data.json", len(live), "bytes,",
              len(json.loads(live)["entries"]), "sessions, matches the build")
        # The Encyclopedia tab: its front page and search index answer, and the index is this build's.
        search = os.path.join(DIST, "encyclopedia", "search.json")
        if os.path.isfile(search):
            request = urllib.request.Request(URL + "encyclopedia/search.json", headers={"Accept-Encoding": "identity"})
            with urllib.request.urlopen(request, timeout=15) as response:
                got = len(response.read())
            with urllib.request.urlopen(URL + "encyclopedia/", timeout=15) as response:
                front = response.status
            if got != os.path.getsize(search):
                sys.exit("encyclopedia/search.json on the box is %d bytes, expected %d" % (got, os.path.getsize(search)))
            print("live:", URL + "encyclopedia/", front, "· search.json", got, "bytes, matches the build")
        # The Memory hub (memory.html + memory.json), once the build writes it.
        built_memory = os.path.join(DIST, "memory.json")
        if os.path.isfile(built_memory):
            with urllib.request.urlopen(URL + "memory.html", timeout=15) as response:
                memory_page = response.status
            request = urllib.request.Request(URL + "memory.json", headers={"Accept-Encoding": "identity"})
            with urllib.request.urlopen(request, timeout=15) as response:
                live = response.read()
            with open(built_memory, "rb") as built:
                local = built.read()
            if live != local:
                sys.exit("memory.json on the box (%d bytes) isn't the one just built (%d bytes)" % (len(live), len(local)))
            print("live:", URL + "memory.html", memory_page, "· memory.json", len(live), "bytes, matches the build")
        # The Eunomia page's snapshot, when the build had one (it's optional: made on the laptop).
        built_eunomia = os.path.join(DIST, "eunomia-data.json")
        if os.path.isfile(built_eunomia):
            request = urllib.request.Request(URL + "eunomia-data.json", headers={"Accept-Encoding": "identity"})
            with urllib.request.urlopen(request, timeout=15) as response:
                live = response.read()
            with open(built_eunomia, "rb") as built:
                local = built.read()
            if live != local:
                sys.exit("eunomia-data.json on the box (%d bytes) isn't the one just built (%d bytes)" % (len(live), len(local)))
            snapshot = json.loads(live)
            print("live:", URL + "eunomia.html", "· eunomia-data.json", len(snapshot["memories"]), "memories, snapshot of",
                  snapshot["generated_at"] + ", matches the build")
        if local_hash:
            live_hash = confluence_hash(lambda: urllib.request.urlopen(URL + CONFLUENCE + "/build-hash.txt", timeout=15).read().decode())
            if live_hash != local_hash:
                sys.exit("encyclopedia/confluence on the box isn't this build's (hash differs)")
            print("live:", URL + CONFLUENCE + "/", "· build hash matches" + (" (not re-sent)" if keep_confluence else " (sent)"))
        break
    except OSError:
        time.sleep(1)
else:
    sys.exit("the page did not answer at " + URL)
