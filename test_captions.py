import unittest
from unittest.mock import patch

import captions


class CaptionTests(unittest.TestCase):
    def cues(self, words, line=None, start=10, end=18):
        transcript = [{"word": word, "start": a, "end": b} for word, a, b in words]
        clip = {"episode": "S01E01", "line": 1, "clip_start": start, "clip_end": end}
        with patch("captions.library.spoken", return_value=transcript), \
                patch("captions.script", return_value={1: line}):
            return captions.for_clip(clip)

    def test_partial_line_and_sentence_timing(self):
        cues = self.cues([("Earlier.", 9, 9.75), ("Who?", 10.2, 10.6), ("Me.", 10.9, 11.25),
                          ("Later.", 12, 13)], end=11.5)
        self.assertEqual(cues, [{"start": 0.2, "end": 0.9, "lines": ["Who?"]},
                                {"start": 0.9, "end": 1.5, "lines": ["Me."]}])

    def test_pause_and_title(self):
        first, last = self.cues([("Dr.", 10.2, 10.45), ("Jones", 10.5, 11),
                                 ("left.", 14, 14.3)])
        self.assertEqual(first["lines"], ["Dr. Jones"])
        self.assertLess(first["end"], last["start"])
        self.assertEqual(last["start"], 4)

    def test_delayed_punchline(self):
        first, last = self.cues([("I", 10, 10.2), ("got", 10.2, 10.6), ("tickets,", 10.6, 11),
                                 ("for", 11.3, 11.5), ("last", 11.5, 11.8), ("week.", 11.8, 12)])
        self.assertEqual(first["lines"], ["I got tickets,"])
        self.assertEqual(last["lines"], ["for last week."])
        self.assertEqual(first["end"], last["start"])
        self.assertEqual(last["start"], 1.3)

    def test_script_spelling_and_cut_boundary(self):
        line = {"text": "Nice. A cupcake!", "start": 10, "end": 12, "coverage": 1}
        cues = self.cues([("Nice,", 10, 10.5), ("a", 10.6, 10.8), ("cup", 11, 11.5),
                          ("cake!", 11.5, 12), ("The", 12, 12.1)], line, end=12.1)
        self.assertEqual([c["lines"] for c in cues], [["Nice."], ["a cupcake!"]])

    def test_long_sentence(self):
        words = "I thought it was a good idea to take the train because I could read a book on the way."
        cues = self.cues([(w, 10 + i * 0.3, 10.2 + i * 0.3) for i, w in enumerate(words.split())])
        self.assertGreater(len(cues), 1)
        self.assertEqual(" ".join(s for c in cues for s in c["lines"]), words)
        for cue in cues:
            self.assertLessEqual(len(cue["lines"]), 2)
            self.assertTrue(all(len(s) <= captions.COLUMNS for s in cue["lines"]))

    def test_missing_transcript(self):
        with patch("captions.library.spoken", side_effect=FileNotFoundError):
            self.assertEqual(captions.for_clip({"episode": "S01E01"}), [])


if __name__ == "__main__":
    unittest.main()
