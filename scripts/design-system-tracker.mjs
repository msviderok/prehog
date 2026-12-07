import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { lstatSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'

const hostname = '127.0.0.1'
const port = Number(process.argv[2] ?? 47392)
const planPath = fileURLToPath(new URL('../docs/design-system-plan.md', import.meta.url))
const pageUrl = new URL('design-system-tracker.html', import.meta.url)
const stageHeading = /^### Stage (\d+) — (.+?)(?: \((~[^)]+)\))?$/
const taskLine = /^([-*+] \[)([ xX])\][ \t]+(\S.*)$/

function parsePlan(source) {
  const stages = []
  const lines = source.split('\n')
  let stage
  let task

  for (const [index, rawLine] of lines.entries()) {
    const line = rawLine.trimEnd()
    const heading = stageHeading.exec(line)
    if (heading) {
      const [, number, title, estimate] = heading
      stage = { number, title, estimate, tasks: [] }
      stages.push(stage)
      task = undefined
      continue
    }
    if (/^#{1,3} /.test(line)) stage = undefined
    if (!stage) continue

    const checkbox = taskLine.exec(line)
    if (checkbox) {
      const [, , mark, text] = checkbox
      task = { line: index + 1, done: mark !== ' ', text, notes: [] }
      stage.tasks.push(task)
      continue
    }
    const note = /^[ \t]+[-*+] (.+)$/.exec(line)
    if (task && note) task.notes.push(note[1])
  }

  const revision = `"${createHash('sha256').update(source).digest('hex')}"`
  return { revision, stages }
}

function send(response, status, type, body, headers = {}) {
  response.writeHead(status, {
    'Cache-Control': 'no-store',
    'Content-Type': `${type}; charset=utf-8`,
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  })
  response.end(body)
}

function sendJson(response, status, data) {
  send(response, status, 'application/json', JSON.stringify(data))
}

function savePlan(source, updated) {
  const file = lstatSync(planPath)
  if (!file.isFile()) throw new Error('The plan must be a regular file.')

  const temporaryPath = `${planPath}.${randomUUID()}.tmp`
  try {
    writeFileSync(temporaryPath, updated, { flag: 'wx', mode: file.mode & 0o777 })
    // Recheck after preparing the replacement so a newer edit can be kept.
    if (readFileSync(planPath, 'utf8') !== source) return false
    renameSync(temporaryPath, planPath)
    return true
  } finally {
    rmSync(temporaryPath, { force: true })
  }
}

function updateTask(request, response, url) {
  const line = Number(url.searchParams.get('line'))
  const checked = url.searchParams.get('done')
  if (!Number.isSafeInteger(line) || line < 1 || (checked !== 'true' && checked !== 'false')) {
    return sendJson(response, 400, { error: 'Choose a task and try again.' })
  }

  const source = readFileSync(planPath, 'utf8')
  const plan = parsePlan(source)
  const conflict = { error: 'The Markdown plan changed. Reload the plan and try again.' }
  if (request.headers['if-match'] !== plan.revision) return sendJson(response, 412, conflict)

  const task = plan.stages.flatMap((stage) => stage.tasks).find((candidate) => candidate.line === line)
  if (!task) return sendJson(response, 404, { error: 'Task not found. Reload the plan and try again.' })
  const done = checked === 'true'
  if (task.done === done) return sendJson(response, 200, plan)

  const lines = source.split('\n')
  const original = lines[line - 1]
  const markIndex = taskLine.exec(original.trimEnd())[1].length
  lines[line - 1] = `${original.slice(0, markIndex)}${done ? 'x' : ' '}${original.slice(markIndex + 1)}`
  const updated = lines.join('\n')
  if (!savePlan(source, updated)) return sendJson(response, 412, conflict)
  return sendJson(response, 200, parsePlan(updated))
}

const server = createServer((request, response) => {
  const host = `${hostname}:${server.address().port}`
  const origin = `http://${host}`
  if (request.headers.host !== host) return sendJson(response, 403, { error: 'Open the tracker at its local URL.' })

  try {
    const url = new URL(request.url, origin)
    if ((request.method === 'GET' || request.method === 'HEAD') && url.pathname === '/') {
      const nonce = randomBytes(18).toString('base64')
      const page = readFileSync(pageUrl, 'utf8')
      return send(response, 200, 'text/html', page.replaceAll('TRACKER_NONCE', nonce), {
        'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`,
      })
    }
    if (request.method === 'GET' && url.pathname === '/plan.md') {
      return send(response, 200, 'text/plain', readFileSync(planPath, 'utf8'))
    }
    if (request.method === 'GET' && url.pathname === '/api/plan') {
      return sendJson(response, 200, parsePlan(readFileSync(planPath, 'utf8')))
    }
    if (request.method === 'PATCH' && url.pathname === '/api/plan') {
      if (request.headers.origin !== origin)
        return sendJson(response, 403, { error: 'Open the tracker at its local URL.' })
      return updateTask(request, response, url)
    }
    return sendJson(response, 404, { error: 'Page not found.' })
  } catch (error) {
    console.error(error.message)
    if (error.code === 'ENOENT') {
      return sendJson(response, 404, { error: 'Put docs/design-system-plan.md in this checkout and reload the plan.' })
    }
    return sendJson(response, 500, {
      error: 'The tracker could not read or save the plan. Check the tracker terminal and try again.',
    })
  }
})

server.on('error', (error) => {
  console.error(
    error.code === 'EADDRINUSE'
      ? `Port ${port} is in use. Stop the other tracker terminal and run this action again.`
      : error.message,
  )
  process.exitCode = 1
})
server.listen(port, hostname, () => {
  console.log(`Design System Tracker http://${hostname}:${server.address().port}`)
})
