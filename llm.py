# Select the language model that writes and picks: Claude or an OpenAI model.
# Set SEINFELD_PROVIDER=openai to change the default for all scripts.
# ask.py --provider and the web page change it for one question.

import os
import sys

import claude_cli
import codex_cli

PROVIDERS = {"anthropic": ("Claude", claude_cli.ask), "openai": ("Codex", codex_cli.ask)}
DEFAULT = os.environ.get("SEINFELD_PROVIDER") or "anthropic"
_provider = DEFAULT


def use(provider=None):
    # None goes back to the default.
    global _provider
    provider = provider or DEFAULT
    if provider not in PROVIDERS:
        sys.exit(f"Unknown provider {provider!r}. Use one of: {', '.join(PROVIDERS)}")
    _provider = provider


def provider():
    return _provider


def name():
    return PROVIDERS[_provider][0]


def ask(*args, **kwargs):
    return PROVIDERS[_provider][1](*args, **kwargs)


use()  # stop now if SEINFELD_PROVIDER is not correct
