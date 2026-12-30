# One plain request to an OpenAI model through the local Codex CLI (codex exec).
# It uses the CLI login, so no API key is necessary.

import json
import subprocess
import sys
import tempfile
from pathlib import Path

MODEL = None  # None: the CLI selects its default model
# Without these features the model has no tool that works. It can only write the reply.
# This is important, because the typed text can come from a stranger.
DISABLE = ("shell_tool", "unified_exec", "code_mode_host", "apps", "plugins", "hooks", "goals",
           "view_image", "image_generation")
CONFIG = ('approval_policy="never"', "skills.include_instructions=false", "skills.bundled.enabled=false",
          "include_permissions_instructions=false", "include_environment_context=false",
          "include_apps_instructions=false")


def ask(system, prompt, schema, effort, timeout=None, model=MODEL):
    # The same contract as claude_cli.ask.
    # Codex still reads ~/.codex/AGENTS.md. No option prevents this.
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        (tmp / "system.txt").write_text(system, encoding="utf-8")
        (tmp / "schema.json").write_text(json.dumps(schema))
        (tmp / "work").mkdir()  # an empty folder, so that Codex finds no project files
        cmd = ["codex", "exec", "--ephemeral", "--ignore-user-config", "--ignore-rules",
               "--skip-git-repo-check", "--cd", str(tmp / "work"), "--sandbox", "read-only",
               "--web-search", "disabled", "--no-subagents", "--effort", effort,
               "--output-schema", str(tmp / "schema.json"),
               "--output-last-message", str(tmp / "reply.json"),
               "-c", f"model_instructions_file={json.dumps(str(tmp / 'system.txt'))}"]
        for c in CONFIG:
            cmd += ["-c", c]
        for d in DISABLE:
            cmd += ["--disable", d]
        if model:
            cmd += ["--model", model]
        try:
            run = subprocess.run([*cmd, "-"], input=prompt, capture_output=True, text=True, timeout=timeout)
        except subprocess.TimeoutExpired:
            return None
        if run.returncode != 0:
            # For example: not logged in, or an unknown model. This is a setup fault.
            sys.exit(f"codex failed ({run.returncode}): {(run.stderr.strip() or run.stdout)[-500:]}")
        try:
            return json.loads((tmp / "reply.json").read_text(encoding="utf-8"))
        except (FileNotFoundError, json.JSONDecodeError):
            return None
