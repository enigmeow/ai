# token-gauge

Read `README.md` in this folder first. It is the full handoff for this mod: what it does, where it lives, how to test it, the gotchas found while building it, what is proven live and what is not (§6), and the first thing to do next: the live test of the reworked goal pause (v0.8.0), which is unit-tested only.

Changing the `classic.Stop` hook, or anything else that loosens a hold on Claude, is refused by Claude Code's auto mode as self-modification. It needs the owner's approval at a prompt (manual approval mode), not a yes in conversation.

Edit this folder (`~/.claude/skills/token-gauge/`), not any copy under `~/.claude/dev-mods/`. Load the `plugin-authoring` skill before changing the hooks. After any change: `claude plugin validate .` and `claude plugin test .` (19 pass), and update `README.md`.
