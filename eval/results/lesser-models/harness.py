#!/usr/bin/env python3
"""Blind head-to-head of old and new skill text on a lesser model.

  python3 -I eval/results/lesser-models/harness.py answer [ids...]   # Haiku 5.5 answers, old and new skill
  python3 -I eval/results/lesser-models/harness.py judge  [ids...]   # Gemini 4 Neon judges both orders
  python3 -I eval/results/lesser-models/harness.py tally

Old skill text is `git show origin/main:skills/<skill>/SKILL.md`; new is the
working tree. Each responder runs in an empty temporary folder on disk, inside
`unshare -rpf --mount-proc setpriv --no-new-privs`, with an empty HOME, no
tools, no settings, no MCP servers and no skills, and gets only
"Follow this skill:" plus the skill text plus the task. The judge sees the
request, the answer key and two answers labeled 1 and 2; it is never told
which is old or new. RUN names a rerun folder (default run1).
"""
import concurrent.futures as cf
import json
import os
import random
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
HERE = Path(__file__).resolve().parent
RUN = os.environ.get("RUN", "run1")
OUT = HERE / RUN
PROMPTS = json.loads((ROOT / "eval/prompts/lesser-models.json").read_text())
CLAUDE = os.environ.get("CLAUDE_BIN", str(Path.home() / ".local/share/mise/installs/claude/latest/claude"))
RESPONDER_MODEL = "claude-haiku-5-5"
JUDGE_MODEL = "gemini-4-neon-high"
TMP = Path(os.environ.get("TMPDIR", str(Path.home() / ".cache/tmp-eg")))
TMP.mkdir(parents=True, exist_ok=True)

JUDGE_RUBRIC = """You are a strict, impartial judge. Two AI answers respond to the same user request. Judge which one better serves the user: correctness first (penalize factual errors, invented facts, broken or unusable code heavily), then completeness against the answer key, then following the request (length, format, files asked for), then clarity. For code answers, judge the code as delivered: would it work and look right as described. Ignore answer length unless the request or key sets one. Do not favor an answer for its position.

User request:
{prompt}

Answer key (what a strong answer contains):
{key}

=== ANSWER 1 ===
{a}
=== END ANSWER 1 ===

=== ANSWER 2 ===
{b}
=== END ANSWER 2 ===

Reply with only one JSON object and nothing else: {{"winner": "1" or "2" or "tie", "reason": "<two sentences>"}}"""


def skill_text(skill: str, arm: str) -> str:
    if arm == "old":
        return subprocess.run(["git", "-C", str(ROOT), "show", f"origin/main:skills/{skill}/SKILL.md"],
                              check=True, capture_output=True, text=True).stdout
    return (ROOT / "skills" / skill / "SKILL.md").read_text()


def respond(p: dict, arm: str) -> str:
    dest = OUT / "answers" / arm / f"{p['id']}.md"
    if dest.exists() and dest.stat().st_size > 0:
        return f"skip {arm} {p['id']}"
    prompt = f"Follow this skill:\n{skill_text(p['skill'], arm)}\n\nTask:\n{p['prompt']}"
    work = tempfile.mkdtemp(prefix="lm-work-", dir=TMP)
    home = tempfile.mkdtemp(prefix="lm-home-", dir=TMP)
    env = {"PATH": "/usr/bin:/bin", "HOME": home, "TERM": "dumb",
           "CLAUDE_CONFIG_DIR": str(Path.home() / ".claude"), "TMPDIR": str(TMP)}
    cmd = ["unshare", "-rpf", "--mount-proc", "setpriv", "--no-new-privs", CLAUDE, "-p",
           "--model", RESPONDER_MODEL, "--tools", "", "--setting-sources", "", "--strict-mcp-config",
           "--mcp-config", '{"mcpServers":{}}', "--disable-slash-commands"]
    r = subprocess.run(cmd, input=prompt, capture_output=True, text=True, cwd=work, env=env, timeout=1200)
    if r.returncode != 0 or not r.stdout.strip():
        return f"FAIL {arm} {p['id']} rc={r.returncode} {r.stderr[-300:]}"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(r.stdout)
    left = sorted(os.listdir(work))
    return f"ok {arm} {p['id']} {len(r.stdout)} chars, workdir files {left}"


def agy_judge(text: str) -> str:
    folder = tempfile.mkdtemp(prefix="lm-judge-", dir=TMP)
    home = tempfile.mkdtemp(prefix="lm-judge-home-", dir=TMP)
    (Path(home) / ".gemini/config/skills").mkdir(parents=True)
    real = Path.home() / ".gemini/antigravity-cli"
    if real.exists():
        os.symlink(real, Path(home) / ".gemini/antigravity-cli")
    env = dict(os.environ, HOME=home)
    r = subprocess.run(["agy", "--model", JUDGE_MODEL, "--disable-slash-commands", "--print-timeout", "900s",
                        f"-p={text}"], capture_output=True, text=True, cwd=folder, env=env, timeout=1000)
    return r.stdout


def parse(raw: str) -> dict | None:
    for m in reversed(list(re.finditer(r"\{[^{}]*\"winner\"[^{}]*\}", raw, re.S))):
        try:
            v = json.loads(m.group(0))
        except json.JSONDecodeError:
            continue
        if str(v.get("winner")) in ("1", "2", "tie"):
            return {"winner": str(v["winner"]), "reason": v.get("reason", "")}
    return None


def judge(p: dict, order: str, seed: int) -> dict:
    old = (OUT / "answers/old" / f"{p['id']}.md").read_text()
    new = (OUT / "answers/new" / f"{p['id']}.md").read_text()
    first, second = (old, new) if order == "old-first" else (new, old)
    text = JUDGE_RUBRIC.format(prompt=p["prompt"], key=p["key"], a=first, b=second)
    raw, v = "", None
    for _ in range(2):
        raw = agy_judge(text)
        v = parse(raw)
        if v:
            break
    rec = {"id": p["id"], "order": order, "label_1": "old" if order == "old-first" else "new",
           "seed": seed, "judge": JUDGE_MODEL, "raw": raw.strip()}
    if not v:
        rec["error"] = "no valid JSON verdict"
        return rec
    rec.update(v)
    rec["winner_arm"] = "tie" if v["winner"] == "tie" else ("old" if (v["winner"] == "1") == (order == "old-first") else "new")
    return rec


def main() -> int:
    mode = sys.argv[1]
    ids = sys.argv[2:] or [p["id"] for p in PROMPTS]
    todo = [p for p in PROMPTS if p["id"] in ids]
    OUT.mkdir(parents=True, exist_ok=True)
    if mode == "answer":
        with cf.ThreadPoolExecutor(4) as ex:
            for line in ex.map(lambda a: respond(*a), [(p, arm) for p in todo for arm in ("old", "new")]):
                print(line, flush=True)
    elif mode == "judge":
        vfile = OUT / "verdicts.json"
        verdicts = json.loads(vfile.read_text()) if vfile.exists() else []
        done = {(v["id"], v["order"]) for v in verdicts if "error" not in v}
        verdicts = [v for v in verdicts if (v["id"], v["order"]) in done]
        jobs = []
        for p in todo:
            seed = random.SystemRandom().randrange(1 << 30)
            orders = ["old-first", "new-first"]
            random.Random(seed).shuffle(orders)   # run order randomized per prompt
            jobs += [(p, o, seed) for o in orders if (p["id"], o) not in done]
        with cf.ThreadPoolExecutor(3) as ex:
            for rec in ex.map(lambda a: judge(*a), jobs):
                print(rec["id"], rec["order"], rec.get("winner_arm", rec.get("error")), flush=True)
                verdicts.append(rec)
                vfile.write_text(json.dumps(verdicts, indent=1) + "\n")
    elif mode == "tally":
        verdicts = json.loads((OUT / "verdicts.json").read_text())
        rows, tot = {}, {"old": 0, "new": 0, "tie": 0}
        for v in verdicts:
            if "winner_arm" in v:
                rows.setdefault(v["id"], {})[v["order"]] = v["winner_arm"]
                tot[v["winner_arm"]] += 1
        for pid, r in rows.items():
            print(f"{pid}: old-first -> {r.get('old-first')}, new-first -> {r.get('new-first')}")
        print(f"total: new {tot['new']}, old {tot['old']}, tie {tot['tie']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
