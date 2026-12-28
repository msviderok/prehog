#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { createInterface } from 'node:readline/promises'
import { stdin as input, stdout as output } from 'node:process'

const cwd = process.cwd()

function run(cmd, args, { capture = false, allowFail = false } = {}) {
  const res = spawnSync(cmd, args, {
    cwd,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
  })
  if (res.status !== 0 && !allowFail) {
    if (capture && res.stderr) process.stderr.write(res.stderr)
    process.exit(res.status ?? 1)
  }
  return res
}

function getBranch() {
  return run('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { capture: true }).stdout.trim()
}

function defaultCommitMessage(branch) {
  const cleaned = branch
    .replace(/^(t3|feat|fix|chore)\//, '')
    .replace(/[-_]+/g, ' ')
    .trim()
  return cleaned || 'update'
}

function getDefaultBranch() {
  const res = run('git', ['symbolic-ref', 'refs/remotes/origin/HEAD'], {
    capture: true,
    allowFail: true,
  })
  if (res.status === 0 && res.stdout.trim()) {
    return res.stdout.trim().replace(/^refs\/remotes\/origin\//, '')
  }
  return 'main'
}

function findWorktreeForBranch(branchName) {
  const res = run('git', ['worktree', 'list', '--porcelain'], {
    capture: true,
    allowFail: true,
  })
  if (res.status !== 0) return null

  const targetRef = `refs/heads/${branchName}`
  for (const block of res.stdout.trim().split(/\r?\n\r?\n/)) {
    let wtPath = null
    let wtBranch = null
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith('worktree ')) wtPath = line.slice('worktree '.length).trim()
      if (line.startsWith('branch ')) wtBranch = line.slice('branch '.length).trim()
    }
    if (wtPath && wtBranch === targetRef) return wtPath
  }
  return null
}

function syncLocalDefaultBranch() {
  const defaultBranch = getDefaultBranch()
  const mainWorktree = findWorktreeForBranch(defaultBranch)

  if (mainWorktree) {
    // Git keeps uncommitted edits, and refuses the pull if it would overwrite any of them.
    console.log(`\n[ship] Fast-forwarding local "${defaultBranch}" in ${mainWorktree}...`)
    const pull = run('git', ['-C', mainWorktree, 'pull', '--ff-only', 'origin', defaultBranch], {
      allowFail: true,
    })
    if (pull.status !== 0) {
      console.warn(
        `\n[ship] WARNING: local "${defaultBranch}" is still outdated. Fix the error above, then run:\n  git -C "${mainWorktree}" pull --ff-only origin ${defaultBranch}`,
      )
    }
    return
  }

  console.log(`\n[ship] Updating local "${defaultBranch}" ref from origin...`)
  const fetch = run('git', ['fetch', 'origin', `${defaultBranch}:${defaultBranch}`], {
    allowFail: true,
  })
  if (fetch.status !== 0) {
    console.warn(`[ship] Could not fast-forward local "${defaultBranch}" ref.`)
  }
}

function getExistingPr() {
  const res = run('gh', ['pr', 'view', '--json', 'number,url,title,state'], {
    capture: true,
    allowFail: true,
  })
  if (res.status !== 0 || !res.stdout.trim()) return null
  try {
    const pr = JSON.parse(res.stdout)
    return pr.state === 'OPEN' ? pr : null
  } catch {
    return null
  }
}

/** The PR of this branch, if it was merged with exactly the commit that is here. */
function getShippedPr() {
  const res = run('gh', ['pr', 'view', '--json', 'number,url,state,headRefOid'], {
    capture: true,
    allowFail: true,
  })
  if (res.status !== 0 || !res.stdout.trim()) return null
  const head = run('git', ['rev-parse', 'HEAD'], { capture: true }).stdout.trim()
  try {
    const pr = JSON.parse(res.stdout)
    return pr.state === 'MERGED' && pr.headRefOid === head ? pr : null
  } catch {
    return null
  }
}

const autoYes = process.argv.includes('--yes') || !process.stdin.isTTY
const rl = autoYes ? null : createInterface({ input, output })

try {
  const branch = getBranch()
  if (branch === 'main' || branch === 'master' || branch === 'HEAD') {
    console.error(`[ship] Refusing to ship from branch "${branch}". Switch to a feature branch first.`)
    process.exit(1)
  }

  // 1. Commit uncommitted changes if any
  const status = run('git', ['status', '--porcelain'], { capture: true }).stdout.trim()
  if (status) {
    console.log('\nUncommitted changes:')
    run('git', ['status', '-s'])
    const fallback = defaultCommitMessage(branch)
    const answer = rl ? (await rl.question(`\nCommit message [${fallback}]: `)).trim() : ''
    const message = answer || fallback
    run('git', ['add', '-A'])
    run('git', ['commit', '-m', message])
  } else {
    console.log('[ship] Working tree clean, skipping commit.')
    // Settling a thread ships too. Without this it opens a second PR for what is already merged.
    const shipped = getShippedPr()
    if (shipped) {
      console.log(`[ship] Already merged as PR #${shipped.number}: ${shipped.url}`)
      syncLocalDefaultBranch()
      process.exit(0)
    }
  }

  // 2. Push branch
  console.log(`\n[ship] Pushing ${branch}...`)
  run('git', ['push', '-u', 'origin', 'HEAD'])

  // 3. Create or reuse PR
  let pr = getExistingPr()
  if (pr) {
    console.log(`\n[ship] Using existing PR #${pr.number}: ${pr.url}`)
  } else {
    console.log('\n[ship] Creating pull request...')
    run('gh', ['pr', 'create', '--fill'])
    pr = getExistingPr()
    if (!pr) {
      console.error('[ship] PR created, but could not fetch PR metadata.')
      process.exit(1)
    }
    console.log(`\n[ship] Opened PR #${pr.number}: ${pr.url}`)
  }

  // 4. Confirm merge (skipped in non-interactive / --yes mode)
  console.log(`\nPR #${pr.number}: ${pr.title}`)
  console.log(`URL: ${pr.url}`)
  if (rl) {
    const confirm = (await rl.question(`\nConfirm merge PR #${pr.number} (squash + delete branch)? [y/N]: `))
      .trim()
      .toLowerCase()

    if (confirm !== 'y' && confirm !== 'yes') {
      console.log('[ship] Merge cancelled. PR remains open.')
      process.exit(0)
    }
  } else {
    console.log('[ship] Non-interactive mode: auto-merging...')
  }

  // 5. Merge
  console.log(`\n[ship] Merging PR #${pr.number}...`)
  run('gh', ['pr', 'merge', String(pr.number), '--squash', '--delete-branch'])
  console.log(`[ship] Merged PR #${pr.number}.`)

  // 6. Fast-forward local default branch (e.g. main) in its worktree
  syncLocalDefaultBranch()
} finally {
  rl?.close()
}
