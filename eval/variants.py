# The systems to compare. Each function takes a question and returns {"pick": hit, ...}.
#
# Results of 2026-12-28 on the dev questions. The value is the part of the clips that get a
# real laugh (7 or more of 10) from the independent judge, sonnet. The noise is about 5 points.
#   20%  answers     6 written jokes, 30 nearest lines of the full show, pick
#   39%  wide        the same with 200 nearest lines
#   26%  answers, but its search has only the library lines (31% with 200 lines).
#        This is near the main mode, but the main mode does not use the "good" lines.
#   38%  library in the prompt, no pick step
#   60%  library     library in the prompt, 12 lines, pick
# These changes to "library" did not make it better:
#   high effort, 25 lines, the "good" lines in the prompt, 4 or 6 readers that each read a part,
#   two readers with a different line order, written jokes in the same pick, a rating for each
#   line in place of a pick, comic angles before the search, one request for the two steps.

import sys
import threading
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))
import answers as written_answers
import library as funny_lines
import pick
import search

_index = {}
_lock = threading.Lock()  # the embedding model is not safe for threads


def prepare(systems):
    # Load before the threads start.
    if "library" in systems:
        _index["library"] = funny_lines.load()
    if {"answers", "wide"} & set(systems):
        _index["answers"] = written_answers.load()
        search.embed(["load the model"])


    # The main mode, with the lines of these grades.
    for name, grades in (("answers_great", ("great", "iconic")),
                         ("answers_good", ("great", "iconic", "good"))):
        if name in systems:
            funny_lines.GRADES = grades  # load() reads it
            _index[name] = written_answers.load(only_library=True)
            print(f"{name}: {len(_index[name][1])} lines")
            search.embed(["load the model"])


def result(question, hits):
    return {"pick": pick.pick(question, hits)[0], "hits": [f"{h['speaker']}: {h['text']}" for h in hits]}


def library(question):
    return result(question, funny_lines.search(question, _index["library"]))


def answers(question, k=30, index="answers"):
    written = written_answers.write(question)
    with _lock:
        hits = written_answers.search(written, _index[index], k=k)
    return {**result(question, hits), "written": written}


def wide(question):
    return answers(question, 200)


def answers_great(question):
    return answers(question, index="answers_great")


def answers_good(question):
    return answers(question, index="answers_good")
