#!/usr/bin/env python3
"""VietDuo upstream sync.
Dựng nhánh mirror `upstream-vd` = cây file OpenMausBot đã đổi tên sang VietDuo,
rồi merge vào nhánh sync. Ghi SHA upstream đã sync vào .upstream-sync.

  python3 scripts/upstream/sync.py [--upstream-ref upstream/main] [--no-merge]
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
    ap.add_argument("--mirror-branch", default="upstream-vd")
    ap.add_argument("--no-merge", action="store_true")
    a = ap.parse_args()
    root = git("rev-parse", "--show-toplevel"); os.chdir(root)
    pats = load_excludes()
    state = ".upstream-sync"
    last = open(state).read().split()[0] if os.path.exists(state) else None
    target = git("rev-parse", a.upstream_ref)
    if not last: raise SystemExit(".upstream-sync missing: write the fork-point SHA first")
    if git("rev-parse", last) == target: print("Up to date with", target[:10]); return
    print(f"Upstream {last[:10]}..{target[:10]}: {git('rev-list','--count',f'{last}..{target}')} commits")
    has_mirror = subprocess.run(["git","rev-parse","--verify","-q",a.mirror_branch],capture_output=True).returncode == 0
    if not has_mirror:
        t0 = mirror_tree(last, pats)
        m0 = git("commit-tree", t0, "-m", f"upstream-vd: OpenMausBot {last} (rebranded, base)")
        git("branch", a.mirror_branch, m0)
        # mark base as already merged into current branch
        git("merge", "-s", "ours", "--allow-unrelated-histories", "--no-edit", "-m", f"Record upstream base {last[:10]} as merged (upstream-vd)", m0)
        print("Created mirror base", m0[:10])
    t1 = mirror_tree(target, pats)
    parent = git("rev-parse", a.mirror_branch)
    log = git("log", "--format=- %h %s", f"{last}..{target}")
    msg = f"upstream-vd: OpenMausBot {target} (rebranded)\n\nUpstream {last[:10]}..{target[:10]}\n\n{log}"
    m1 = git("commit-tree", t1, "-p", parent, "-F", "-", inp=msg.encode()) if False else subprocess.run(["git","commit-tree",t1,"-p",parent,"-F","-"],input=msg.encode(),capture_output=True,check=True).stdout.decode().strip()
    git("branch", "-f", a.mirror_branch, m1)
    print("Mirror commit", m1[:10])
    # rename leftovers check
    pat = "openmausbot|mausbot|\\bomb[_-]"
    def hits(ref):
        out = subprocess.run(["git","grep","-I","-o","-i","-E",pat,ref],capture_output=True).stdout.decode()
        return {l.split(":",1)[1] for l in out.splitlines()}
    new_left = sorted(hits(m1) - hits(parent))
    if new_left: print("WARNING: new upstream names the rebrand map missed (add rules):\n" + "\n".join(new_left[:200]))
    if a.no_merge: return
    r = subprocess.run(["git","merge","--no-ff","--no-commit",m1])
    with open(state,"w") as f: f.write(f"{target}\n# synced {datetime.date.today()} from {a.upstream_ref}\n")
    git("add", state)
    if r.returncode:
        # Files VietDuo owns (version, README, generated data): resolve conflicting hunks with ours,
        # keep upstream's non-conflicting changes.
        keep = [l.strip() for l in open(os.path.join(HERE, "keep-ours.txt")) if l.strip() and not l.startswith("#")]
        for f in git("diff", "--name-only", "--diff-filter=U").splitlines():
            if not any(fnmatch.fnmatch(f, k) for k in keep): continue
            stages = {}
            for n in ("1", "2", "3"):
                s_ = subprocess.run(["git", "show", f":{n}:{f}"], capture_output=True)
                stages[n] = s_.stdout if s_.returncode == 0 else b""
            with tempfile.TemporaryDirectory() as d:
                paths = {}
                for n, data in stages.items():
                    paths[n] = os.path.join(d, n); open(paths[n], "wb").write(data)
                subprocess.run(["git", "merge-file", "-q", "--ours", paths["2"], paths["1"], paths["3"]])
                shutil.copyfile(paths["2"], f)
            git("add", f); print("kept ours on conflicts:", f)
        r.returncode = 1 if git("diff", "--name-only", "--diff-filter=U") else 0
    if r.returncode:
        print("\nMERGE HAS CONFLICTS. Resolve, then: git commit"); print(git("diff","--name-only","--diff-filter=U")); sys.exit(2)
    print("Merge clean; review then: git commit")

if __name__ == "__main__": main()
