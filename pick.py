#!/usr/bin/env python3
# Pick step: Claude chooses the best answer from the search hits.
# pick(question, hits) returns a list of PICKS hits, best first.

import sys

import claude_cli

PICKS = 1  # if you change this, also change the count in SYSTEM
TIMEOUT = 60  # seconds

SYSTEM = """\
You choose the answers for a Seinfeld "magic 8 ball". A person types something, \
and the site plays one short clip from the show as the answer. It can be a question \
or any other statement: a confession, a complaint, a boast, an opinion, a greeting, \
or only one word. The person hears only that clip, with no other part of the scene.

You get what the person typed and a numbered list of candidate lines found by a search. Each \
candidate shows the line said just before it in the show, when there is one, and then \
the line that the clip plays. The line before is there only to help you understand \
the candidate. It is not played.

Choose the funniest candidate as the answer. It must sound like a direct reply to \
what the person typed, and of the candidates that do, the one that gets the biggest \
laugh is the best. A question needs an answer. Any other statement needs a reaction. \
Prefer longer lines, of about 10 words or more: they have more character than a short \
reply. Choose a shorter line only if it is clearly funnier.

A candidate is a bad answer if it only repeats what the person typed or asks it back, if it makes \
sense only with knowledge of the scene, or if it is a fragment. A candidate that is \
about the same subject but does not work as a reply is also bad. If \
no candidate is good, still return the funniest one.

Return only the number of that candidate, as a list with one item."""

SCHEMA = {
    "type": "object",
    "properties": {"picks": {"type": "array", "items": {"type": "integer"}}},
    "required": ["picks"],
    "additionalProperties": False,
}


def prompt(question, hits):
    rows = []
    for n, h in enumerate(hits, 1):
        before = f"   line before: {h['setup_speaker']}: {h['setup']}\n" if h["setup"] else ""
        rows.append(f"{n}.\n{before}   clip: {h['speaker']}: {h['text']}")
    return (f"<typed>\n{question}\n</typed>\n\n"
            "<candidates>\n" + "\n".join(rows) + "\n</candidates>")


def pick(question, hits):
    reply = claude_cli.ask(SYSTEM, prompt(question, hits), SCHEMA, effort="low", timeout=TIMEOUT)
    if reply is None:
        # No usable reply: answer with the best search hits.
        print("pick: no reply from claude, using search order", file=sys.stderr)
        return hits[:PICKS]
    chosen = []
    for n in reply["picks"]:
        if 1 <= n <= len(hits) and hits[n - 1] not in chosen:
            chosen.append(hits[n - 1])
    return chosen[:PICKS] or hits[:PICKS]
