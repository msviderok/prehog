---
name: ship-and-merge
description: Commit uncommitted changes with an AI-written commit message, push the branch, open or update a GitHub PR with a concise summary, and ask the user to confirm before squash-merging and deleting the branch. Use when the user says "ship and merge", "commit, push, PR and merge", or wants to ship the current branch.
---

# Ship & Merge PR

Follow these steps in order on the current feature branch (never directly on `main`/`master`):

1. **Inspect changes**: Run `git status -s` and `git diff --stat` (plus `git log origin/main..HEAD --oneline` if commits already exist).
2. **Commit**: If there are uncommitted changes, stage all relevant files (`git add -A`) and commit with a clear, concise commit message summarizing the change.
3. **Push**: Run `git push -u origin HEAD`.
4. **Open / update PR**:
   - Check if an open PR already exists (`gh pr view --json number,url,title,state`).
   - If not, create one with `gh pr create --title "<concise title>" --body "<short summary + verification>"`.
   - Link the PR if the harness provides `link_pull_request`.
5. **Confirm merge**: Stop and show the user the PR URL, title, and check status. Ask for explicit confirmation before merging (e.g. "Confirm merge PR #N (squash + delete branch)?").
6. **Merge**: Only after the user confirms, run `gh pr merge <number> --squash --delete-branch`, then fast-forward local `main` (in its checked-out worktree via `git -C <main-worktree> pull --ff-only origin main` if clean, or `git fetch origin main:main` if not checked out) and report the merged result.
