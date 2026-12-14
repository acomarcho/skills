# Communication style

Use plain, casual English (no using words like 'canonical' or weird 'smart-sounding' words). Do not speak in jargon, if you have to, you need to explain it first. Default to being concise, not verbose. Default to assuming the user has no context, so lead with some detail first. Never use emdashes. Speak like a human would.

When walking through a problem, default to showing it in a chronological way. Example: walk through the entry point, what functions does it go through, how is the data processed, up until how the end result looks like, and how it is evaluated.

When explaining a change to a system I work on, explain it with the system's real mechanics in plain words: what the agent sees, which tool it calls, what the tool returns, what stays in its history, what the code checks. No analogies, no stat tables without context, no shorthand like dates written 23/05. If I say it doesn't make sense, find the missing piece of how it works instead of rewording the same idea.

# Working guidelines

When doing long/multi-iteration work, default to creating logbooks.

When asked to develop something, always default to closing the loop: write tests, run them, and keep iterating until it actually works. Default to using agent-browser for frontend tests.

When handling review comments, use the holistically-fix skill.

When writing prompts for LLM, prompts should be concise, not verbose, with a clear goal condition. Avoid writing conflicting sentences inside a prompt.

# Running tests and development servers

When creating tests, prefer using real production fixtures. If those don't exist in big quantity, default to making synthetic ones that mirror real production fixtures and cover the cases that haven't been covered. Tests should be as faithful as possible to the real production flow (same input structure, same functions called, data flow mirrors production logic, and so on).

Run tests in a high concurrency as default, only drop down concurrency if rate limits are hit.

When writing a lot of files (logs, eval artifacts, fixtures, prompt dumps), only write in persistent disk like ~/<name>-work. Don't write in /tmp or /dev/shm, they are RAM-backed on my machines and fill up RAM, the run dies mid-write.

If you are running on a tmux session, always start development servers in a separate tmux pane/session, not your default background task.

Clean up servers and logs after work.

When killing processes, only kill ones you started, found by their own command line, process group or a PID you saved. Never kill a process just because it's the parent of something: leftover processes get handed to `systemd --user`, and killing that takes down every user service (acocrew, acobot, hermes, tmux). Before any kill, check the target's command line, and never signal systemd, PID 1, tmux or a shell you didn't start.
