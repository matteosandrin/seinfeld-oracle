# One plain request to Claude through the local Claude Code CLI (claude -p).
# It uses the CLI login, so no API key is necessary.

import json
import subprocess
import sys

MODEL = "opus"  # CLI alias. The CLI selects its newest Opus model.


def ask(system, prompt, schema, effort, timeout=None):
    # Return the reply as an object that obeys the JSON schema.
    # Return None if Claude gave no usable reply or the time limit passed.
    # No tools and no MCP servers: Claude can only write the reply.
    try:
        run = subprocess.run(
            ["claude", "-p", "--output-format", "json", "--json-schema", json.dumps(schema),
             "--system-prompt", system, "--tools", "", "--strict-mcp-config",
             "--no-session-persistence", "--model", MODEL, "--effort", effort],
            input=prompt, capture_output=True, text=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        return None
    if run.returncode != 0:
        # For example: not logged in, or an unknown model. This is a setup fault.
        sys.exit(f"claude failed ({run.returncode}): {run.stderr.strip() or run.stdout[:500]}")
    reply = json.loads(run.stdout)
    if reply.get("is_error"):
        return None
    return reply.get("structured_output")
