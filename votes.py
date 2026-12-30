#!/usr/bin/env python3
# The votes of people on pairs of clips. server.py uses this file for the /vote page.
# Prepare the pairs first: ./run.sh eval/vote_pairs.py
# Print the summary:       ./run.sh votes.py

import json
import random
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).parent
PAIRS = ROOT / "data" / "vote_pairs.jsonl"
VOTES = ROOT / "data" / "votes.jsonl"
WINNERS = ("a", "b", "none")  # none = both are bad


def read(path):
    return [json.loads(x) for x in path.read_text().splitlines()] if path.exists() else []


def key(hit):
    # The name of one clip. A passage has the same line number as its full line.
    return f"{hit['episode']} {hit['line']} {hit['clip_start']}-{hit['clip_end']}"


def voter_name(req):
    name = " ".join(str(req.get("voter") or "").split()).casefold()[:40]
    if not name:
        raise ValueError("the name of the voter is missing")
    return name


def sides(pair, voter):
    # The order is random, but always the same for one voter and one pair.
    # Thus the server knows the order that it showed, and does not trust the browser.
    order = ["pick", "other"]
    random.Random(f"{voter} {pair['id']}").shuffle(order)
    return dict(zip("ab", order))


def next_pair(req):
    # Send only the texts and the clips. The page must not know which clip the model picked.
    voter = voter_name(req)
    pairs = [p for p in read(PAIRS) if all((ROOT / p[s]["clip"]).exists() for s in ("pick", "other"))]
    voted = {v["pair"] for v in read(VOTES) if v["voter"] == voter}
    left = [p for p in pairs if p["id"] not in voted]
    reply = {"done": len(pairs) - len(left), "total": len(pairs), "pair": None}
    if left:
        # The two pairs of a question have the same pick, so keep them far apart.
        seen = [p["question"] for p in pairs if p["id"] in voted]
        p = min(left, key=lambda p: (seen.count(p["question"]),
                                     random.Random(f"{voter} order {p['id']}").random()))
        reply["pair"] = {"id": p["id"], "question": p["question"]}
        for side, which in sides(p, voter).items():
            h = p[which]
            reply["pair"][side] = {"url": "/" + h["clip"], "line": f"{h['speaker']}: {h['text']}"}
    return reply


def vote(req):
    voter, winner = voter_name(req), req.get("winner")
    if winner not in WINNERS:
        raise ValueError(f"the winner must be one of: {', '.join(WINNERS)}")
    pair = next((p for p in read(PAIRS) if p["id"] == req.get("pair")), None)
    if pair is None:
        raise ValueError("unknown pair")
    if any(v["pair"] == pair["id"] and v["voter"] == voter for v in read(VOTES)):
        raise ValueError("you already voted on this pair. Reload the page")
    shown = sides(pair, voter)
    row = {"time": datetime.now().astimezone().isoformat(timespec="seconds"), "voter": voter,
           "pair": pair["id"], "question": pair["question"],
           "a": pair[shown["a"]], "b": pair[shown["b"]],
           "picked": "a" if shown["a"] == "pick" else "b", "winner": winner}
    with VOTES.open("a") as f:
        f.write(json.dumps(row) + "\n")
    return next_pair(req)


def summary():
    rows = read(VOTES)
    if not rows:
        print("No votes yet.")
        return
    print(f"{'voter':20} {'votes':>6} {'model pick':>11} {'other line':>11} {'both bad':>9}   model pick preferred")
    for name in [*sorted({v["voter"] for v in rows}), None]:
        mine = [v for v in rows if name in (None, v["voter"])]
        bad = sum(v["winner"] == "none" for v in mine)
        won = sum(v["winner"] == v["picked"] for v in mine)
        chosen = len(mine) - bad
        rate = f"{won / chosen:.0%} of {chosen}" if chosen else "-"
        print(f"{name or 'TOTAL':20} {len(mine):6} {won:11} {chosen - won:11} {bad:9}   {rate}")
    bad = {v["pair"] for v in rows if v["winner"] == "none"}
    print(f"{len({v['pair'] for v in rows})} different pairs have votes. "
          f"{len(bad)} of them have a \"both bad\" vote.")


if __name__ == "__main__":
    summary()
