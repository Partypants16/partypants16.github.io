"""Put the News page live on the remote box (http://192.168.212.60:8116/, LAN only), or update it.

usage (from apps/my-website/):  python tools/news/deploy.py          build + deploy
                                python tools/news/deploy.py --build  only build dist/ (to check it locally)

Logs in with the SSH key (alias parthbox in ~/.ssh/config, OpenSSH). With REMOTE_BOX_PW set it
uses PuTTY (plink/pscp) and that password instead; it is never stored here.

What it does: builds dist/ (page/ plus the website's shared files: top bar, settings, themes,
Hinglish, the same set as the Claude page) -> zips it with the Caddyfile and compose file ->
uploads to ~/news/ on the box -> swaps in the new site/ -> docker compose up -d -> checks
the page and data/news.json answer.
The news itself is n8n's: the "News reader" workflow writes ~/n8n/news/news.json every hour,
mounted read-only into the container. Nothing here touches it.
"""
import os, shutil, subprocess, sys, tempfile, time, urllib.request, zipfile

HOST = "parth@192.168.212.60"
REMOTE_DIR = "/home/parth/news"
URL = "http://192.168.212.60:8116/"
PUTTY = r"C:\Program Files\PuTTY"
HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.normpath(os.path.join(HERE, "..", ".."))     # apps/my-website
DIST = os.path.join(HERE, "dist")

# The website files the page uses as they are (keep in step with SHARED in claude-timeline/build.py).
SHARED = ["tokens.css", "movies.css", "projects.css", "settings.css", "motion.css", "hinglish.js", "i18n.js",
          "settings.js", "topbar.js", "motion.js", "wallpaper.js", "tools/claude-timeline/page/handoff.js"]
SHARED_DIRS = {"wallpapers": ".js", "wallpaper-files/fonts": ".woff", "wallpaper-files/loveless": ".svg"}

PASSWORD = os.environ.get("REMOTE_BOX_PW")
TARGET = HOST if PASSWORD else "parthbox"
SSH_OPTS = ["-o", "BatchMode=yes", "-o", "ConnectTimeout=15"]


def ssh(command):
    print("box>", command)
    argv = ([os.path.join(PUTTY, "plink.exe"), "-ssh", "-batch", "-pw", PASSWORD, HOST, command] if PASSWORD
            else ["ssh", *SSH_OPTS, TARGET, command])
    subprocess.run(argv, check=True, stdin=subprocess.DEVNULL)


def upload(path, remote):
    argv = ([os.path.join(PUTTY, "pscp.exe"), "-batch", "-q", "-pw", PASSWORD, path, HOST + ":" + remote] if PASSWORD
            else ["scp", "-q", *SSH_OPTS, path, TARGET + ":" + remote])
    subprocess.run(argv, check=True, stdin=subprocess.DEVNULL)


def build():
    # Empty dist/ rather than delete it: on Windows a local test server keeps the folder open.
    os.makedirs(DIST, exist_ok=True)
    for name in os.listdir(DIST):
        path = os.path.join(DIST, name)
        shutil.rmtree(path) if os.path.isdir(path) else os.remove(path)
    shutil.copytree(os.path.join(HERE, "page"), DIST, dirs_exist_ok=True)
    for name in SHARED:
        shutil.copy2(os.path.join(SITE, *name.split("/")), os.path.join(DIST, os.path.basename(name)))
    for folder, ext in SHARED_DIRS.items():
        source = os.path.join(SITE, *folder.split("/"))
        os.makedirs(os.path.join(DIST, *folder.split("/")))
        for name in sorted(os.listdir(source)):
            if name.endswith(ext):
                shutil.copy2(os.path.join(source, name), os.path.join(DIST, *folder.split("/"), name))
    # Where n8n's folder is mounted: it must exist, because site/ is mounted read-only.
    os.makedirs(os.path.join(DIST, "data"))
    count = sum(len(files) for _, _, files in os.walk(DIST))
    print("built dist/: %d files" % count)


def deploy():
    with tempfile.TemporaryDirectory() as scratch:
        archive = os.path.join(scratch, "news-deploy.zip")
        with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as z:
            for folder, dirs, names in os.walk(DIST):
                rel = os.path.relpath(folder, DIST).replace(os.sep, "/")
                if not names and not dirs:   # keep empty folders (data/)
                    z.writestr("site/" + rel + "/", "")
                for name in names:
                    z.write(os.path.join(folder, name), "site/" + ("" if rel == "." else rel + "/") + name)
            z.write(os.path.join(HERE, "Caddyfile"), "Caddyfile")
            z.write(os.path.join(HERE, "docker-compose.yml"), "docker-compose.yml")
        ssh("mkdir -p %s" % REMOTE_DIR)
        upload(archive, REMOTE_DIR + "/news-deploy.zip")
    # python3 -m zipfile, not unzip (keeps UTF-8 names). New site/ beside the old, then swap.
    ssh("rm -rf %s/incoming" % REMOTE_DIR)
    ssh("python3 -m zipfile -e %s/news-deploy.zip %s/incoming" % (REMOTE_DIR, REMOTE_DIR))
    ssh("rm -f %s/news-deploy.zip" % REMOTE_DIR)
    ssh("cp %s/incoming/Caddyfile %s/incoming/docker-compose.yml %s/" % (REMOTE_DIR, REMOTE_DIR, REMOTE_DIR))
    ssh("rm -rf %s/site.old" % REMOTE_DIR)
    ssh("bash -c 'if [ -d %s/site ]; then mv %s/site %s/site.old; fi'" % (REMOTE_DIR, REMOTE_DIR, REMOTE_DIR))
    ssh("mv %s/incoming/site %s/site" % (REMOTE_DIR, REMOTE_DIR))
    ssh("rm -rf %s/incoming %s/site.old" % (REMOTE_DIR, REMOTE_DIR))
    # Recreate so the bind mount points at the new site/ folder (a mount follows the old one).
    ssh("docker compose -f %s/docker-compose.yml up -d --force-recreate" % REMOTE_DIR)

    for attempt in range(30):
        try:
            with urllib.request.urlopen(URL, timeout=10) as response:
                page = response.status
            try:
                with urllib.request.urlopen(URL + "data/news.json", timeout=10) as response:
                    news = "%d bytes" % len(response.read())
            except OSError as problem:
                news = "not there yet (%s): publish the News reader workflow in n8n" % getattr(problem, "code", problem)
            print("live:", URL, page, "· data/news.json", news)
            return
        except OSError:
            time.sleep(2)
    sys.exit("The page did not answer at %s. Check: docker logs news" % URL)


if __name__ == "__main__":
    build()
    if "--build" not in sys.argv:
        deploy()
