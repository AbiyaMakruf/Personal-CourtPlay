---
trigger: always_on
description: Mandatory Multi-Device (Windows & macOS) Git sync and HANDOFF.md handoff rules.
---

# Multi-Device Workflow Rules (Windows & macOS)

You are working on a project that is actively developed across two different operating systems: **Windows** and **macOS**, synchronized via **Git**. Follow these strict rules in every session to ensure seamless context handoff.

## 1. Start of Session (Mandatory Before Any Task)
1. **Sync with Remote:** Run `git status` and `git fetch`. If there are new commits on the remote repository, run `git pull` to ensure the local workspace is up to date.
2. **Load Context:** Read `HANDOFF.md` in the root directory (if it exists) to understand the last completed task, current progress, pending issues, and next steps.
3. **Brief Report:** Give a 2–3 line summary of the latest state from `HANDOFF.md` and confirm you are ready to proceed.

## 2. Initialization (If `HANDOFF.md` Does Not Exist)
If `HANDOFF.md` is missing from the root directory, create it with the following sections:
- **Last Updated:** Date and time
- **Last Device:** Windows / macOS
- **Completed:** Summary of what was just finished
- **In Progress / Blockers:** Current bugs, unfinished tasks, or pending decisions
- **Next Steps:** Clear, actionable items for the next session
- **Environment Notes:** Reminders for any new `.env` keys or dependencies

## 3. End of Task (Mandatory After Completing Changes)
Whenever you finish a prompt that modifies code, configuration, or project structure:
1. **Build Check:** Run `npm run build` and verify it exits with code `0` before committing/pushing so the other device never pulls broken code.
2. **Update `HANDOFF.md`:** Overwrite/update it with a concise summary of what changed, which files were modified, the current status, and what to do next.
3. **Verify Safety:** Run `git status` and ensure secret files (e.g., `.env`, `.env.local`) and local environment folders (e.g., `.vercel`, `.venv`, `node_modules`, `.next`) are NOT staged.
4. **Commit & Push:** Stage the safe changes (`git add`), write a clear commit message (`git commit -m "..."`), and run `git push` to the active branch (`main`).
5. **Deploy Policy:** Deploy to Vercel production (`npx --yes vercel --prod --yes`) only when explicitly requested by the user or when a feature is ready for release.

## 4. Cross-Platform Guidelines
- **Paths:** Never hardcode OS-specific absolute paths (e.g., `C:\...` or `/Users/...`) in repository code, configs, or docs. Always use relative paths.
- **Dependencies:** Whenever adding or removing a package, update `package.json` / `package-lock.json` and note it in `HANDOFF.md` (along with any new `.env` key names, never values).
