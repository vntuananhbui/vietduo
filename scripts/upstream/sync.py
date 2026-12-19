#!/usr/bin/env python3
"""VietDuo upstream sync.
Lấy thay đổi upstream từ commit trong .upstream-sync đến --upstream-ref, đổi tên sang VietDuo,
áp dụng thành MỘT commit của VietDuo (không mang commit/tác giả upstream vào lịch sử),
rồi ghi SHA upstream mới vào .upstream-sync.

  git fetch upstream && python3 scripts/upstream/sync.py [--upstream-ref upstream/main] [--no-commit]
"""
import sys; sys.dont_write_bytecode = True
import argparse, fnmatch, os, re, shutil, subprocess, sys, tarfile, tempfile, io, datetime
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from rebrand_rules import rb

def git(*a, env=None, inp=None):
    r = subprocess.run(["git", *a], capture_output=True, env=env, input=inp)
    if r.returncode: raise SystemExit(f"git {' '.join(a)} failed:\n{r.stderr.decode()}")
    return r.stdout.decode().strip()

def load_excludes():
    pats = []
    p = os.path.join(HERE, "excluded-paths.txt")
    for line in open(p):
        line = line.strip()
        if line and not line.startswith("#"): pats.append(line)
    return pats

def excluded(path, pats):
    for p in pats:
        if p.endswith("/") and path.startswith(p): return True
        if fnmatch.fnmatch(path, p): return True
    return False

def mirror_tree(sha, pats):
    """Return tree id of rebranded upstream snapshot at sha."""
    data = subprocess.run(["git", "archive", "--format=tar", sha], capture_output=True, check=True).stdout
    tmp = tempfile.mkdtemp(prefix="vdsync-")
    idx = os.path.join(tmp, "index")
    env = dict(os.environ, GIT_INDEX_FILE=idx)
    with tarfile.open(fileobj=io.BytesIO(data)) as tf:
        entries = []
        for m in tf.getmembers():
            if not (m.isfile() or m.issym()): continue
            newpath = rb(m.name)
            if excluded(m.name, pats) or excluded(newpath, pats): continue
            if m.issym():
                blob = rb(m.linkname).encode(); mode = "120000"
            else:
                blob = tf.extractfile(m).read()
                if b"\0" not in blob[:8000]:
                    try: blob = rb(blob.decode("utf-8")).encode("utf-8")
                    except UnicodeDecodeError: pass
                mode = "100755" if m.mode & 0o111 else "100644"
            entries.append((mode, blob, newpath))
    # write blobs in one batch
    lines = []
    for mode, blob, path in entries:
        oid = subprocess.run(["git", "hash-object", "-w", "--stdin"], input=blob, capture_output=True, check=True).stdout.decode().strip()
        lines.append(f"{mode} {oid}\t{path}")
    subprocess.run(["git", "update-index", "--index-info"], input=("\n".join(lines)+"\n").encode(), env=env, check=True)
    tree = git("write-tree", env=env)
    shutil.rmtree(tmp)
    return tree

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--upstream-ref", default="upstream/main")
    ap.add_argument("--no-commit", action="store_true")
    a = ap.parse_args()
    root = git("rev-parse", "--show-toplevel"); os.chdir(root)
    pats = load_excludes()
    state = ".upstream-sync"
    if not os.path.exists(state): raise SystemExit(".upstream-sync missing: write the last synced upstream SHA first")
    last = open(state).read().split()[0]
    target = git("rev-parse", a.upstream_ref)
    if git("rev-parse", last) == target: print("Up to date with", target[:10]); return
    n = git("rev-list", "--count", f"{last}..{target}")
    print(f"Upstream {last[:10]}..{target[:10]}: {n} commits")
    # Rebranded snapshots of both upstream points. They live only as loose objects:
    # no upstream commit, author or branch enters VietDuo's history.
    t0 = mirror_tree(last, pats)
    t1 = mirror_tree(target, pats)
    patch = subprocess.run(["git", "diff", "--binary", "--no-renames", t0, t1], capture_output=True, check=True).stdout
    if not patch.strip(): print("No changes after rebrand/excludes")
    # Leak check on what upstream added
    added = "\n".join(l for l in patch.decode("utf-8", "replace").splitlines() if l.startswith("+") and not l.startswith("+++"))
    leaks = sorted(set(re.findall(r"(?i)[^\n]{0,30}(?:openmaus|mausbot|maus|\bomb\b|omb[_-])[^\n]{0,20}", added)))
    if leaks: print("WARNING: upstream names the rebrand map missed (add rules):\n" + "\n".join(leaks[:100]))
    r = subprocess.run(["git", "apply", "--3way", "--index", "--whitespace=nowarn"], input=patch, capture_output=True)
    sys.stderr.write(r.stderr.decode()[-4000:])
    keep = [l.strip() for l in open(os.path.join(HERE, "keep-ours.txt")) if l.strip() and not l.startswith("#")]
    unmerged = [f for f in git("diff", "--name-only", "--diff-filter=U").splitlines() if f]
    for f in unmerged:
        if not any(fnmatch.fnmatch(f, k) for k in keep): continue
        stages = {}
        for k_ in ("1", "2", "3"):
            s_ = subprocess.run(["git", "show", f":{k_}:{f}"], capture_output=True)
            stages[k_] = s_.stdout if s_.returncode == 0 else b""
        with tempfile.TemporaryDirectory() as d:
            p = {}
            for k_, data in stages.items():
                p[k_] = os.path.join(d, k_); open(p[k_], "wb").write(data)
            subprocess.run(["git", "merge-file", "-q", "--ours", p["2"], p["1"], p["3"]])
            shutil.copyfile(p["2"], f)
        git("add", f); print("kept ours on conflicts:", f)
    with open(state, "w") as fh:
        fh.write(f"{target}\n# last synced upstream commit, {datetime.date.today()}\n")
    git("add", state)
    left = git("diff", "--name-only", "--diff-filter=U")
    if r.returncode and left:
        print("\nCONFLICTS to resolve by hand:\n" + left); sys.exit(2)
    if a.no_commit: print("Applied; not committed."); return
    git("commit", "-q", "-m", f"Sync upstream changes up to {target[:10]}\n\nApplies {n} upstream commits as one VietDuo change.\nThe source commit is recorded in .upstream-sync.")
    print("Committed", git("rev-parse", "--short", "HEAD"))

if __name__ == "__main__": main()
