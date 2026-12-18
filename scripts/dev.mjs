import { spawn, spawnSync } from 'node:child_process'
import { createServer } from 'node:net'
import { createHash } from 'node:crypto'
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const stateDir = path.join(root, '.balcao')
const stateFile = path.join(stateDir, 'state.json')
const id = `balcao-${createHash('sha256').update(root).digest('hex').slice(0, 10)}`
const bin = (name) => path.join(root, 'node_modules', '.bin', `${name}${process.platform === 'win32' ? '.cmd' : ''}`)

function command(cmd, args, options = {}) {
  const result = spawnSync(cmd, args, { cwd: root, stdio: 'inherit', env: process.env, shell: process.platform === 'win32' && cmd !== process.execPath, ...options })
  if (result.status !== 0) throw new Error(`Comando falhou: ${cmd} ${args.join(' ')}`)
}

function compose(args) {
  command('docker', ['compose', '-p', id, '-f', path.join(stateDir, 'compose.yaml'), ...args])
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address ? address.port : 0
      server.close((error) => error ? reject(error) : resolve(port))
    })
  })
}

function loadState() {
  try { return JSON.parse(readFileSync(stateFile, 'utf8')) } catch { return undefined }
}

function alive(pid) {
  if (!pid) return false
  try { process.kill(pid, 0); return true } catch { return false }
}

function stopChildren(state) {
  for (const pid of Object.values(state?.pids ?? {})) {
    try {
      if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(pid), '/t', '/f'], { stdio: 'ignore' })
      else process.kill(-pid, 'SIGTERM')
    } catch {}
  }
}

function printState(state) {
  console.log(`API:       http://localhost:${state.apiPort}`)
  console.log(`Front:     http://localhost:${state.webPort}`)
  console.log(`Banco:     ${state.database} (PostgreSQL em 127.0.0.1:${state.dbPort})`)
  console.log(`Anexos:    ${state.uploadDir}`)
  console.log(`Logs:      ${state.logDir}`)
}

async function responds(url) {
  try { return (await fetch(url)).ok } catch { return false }
}

async function servicesRespond(state) {
  return await responds(`http://127.0.0.1:${state.apiPort}/api/health`) && await responds(`http://127.0.0.1:${state.webPort}`)
}

async function start() {
  if (!existsSync(bin('prisma'))) {
    const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
    command(npm, ['ci'])
  }
  mkdirSync(stateDir, { recursive: true })
  const prior = loadState()
  if (prior && Object.values(prior.pids ?? {}).length === 3 && Object.values(prior.pids).every(alive) && await servicesRespond(prior)) {
    command(bin('prisma'), ['migrate', 'deploy', '--schema', 'api/prisma/schema.prisma'], { env: { ...process.env, DATABASE_URL: prior.databaseUrl } })
    command(bin('tsx'), ['api/prisma/seed.ts'], { env: { ...process.env, DATABASE_URL: prior.databaseUrl } })
    printState(prior)
    return
  }
  if (prior) {
    stopChildren(prior)
    try { compose(['down', '--remove-orphans']) } catch {}
  }

  const [dbPort, apiPort, webPort] = await Promise.all([freePort(), freePort(), freePort()])
  const database = id.replaceAll('-', '_')
  const password = `${id}-local`
  const databaseUrl = `postgresql://balcao:${password}@127.0.0.1:${dbPort}/${database}`
  const uploadDir = path.join(stateDir, 'uploads')
  const logDir = path.join(stateDir, 'logs')
  mkdirSync(uploadDir, { recursive: true })
  mkdirSync(logDir, { recursive: true })
  writeFileSync(path.join(stateDir, 'compose.yaml'), `services:\n  db:\n    image: postgres:16\n    environment:\n      POSTGRES_USER: balcao\n      POSTGRES_PASSWORD: ${password}\n      POSTGRES_DB: ${database}\n    ports:\n      - "127.0.0.1:${dbPort}:5432"\n    healthcheck:\n      test: ["CMD-SHELL", "pg_isready -U balcao -d ${database}"]\n      interval: 2s\n      timeout: 3s\n      retries: 30\n`)
  const env = {
    ...process.env,
    DATABASE_URL: databaseUrl,
    AI_MODE: process.env.AI_MODE || 'fake',
    UPLOAD_DIR: uploadDir,
    JWT_SECRET: `${id}-jwt-secret`,
    NODE_ENV: 'development',
    WEB_ORIGIN: `http://localhost:${webPort}`,
    PORT: String(apiPort),
  }
  const state = { id, database, databaseUrl, dbPort, apiPort, webPort, uploadDir, logDir, pids: {} }

  command('docker', ['compose', '-p', id, '-f', path.join(stateDir, 'compose.yaml'), 'up', '-d', '--wait'])
  command(bin('prisma'), ['generate', '--schema', 'api/prisma/schema.prisma'])
  command(bin('prisma'), ['migrate', 'deploy', '--schema', 'api/prisma/schema.prisma'], { env })
  command(bin('tsx'), ['prisma/seed.ts'], { cwd: path.join(root, 'api'), env })

  const services = [
    ['api', bin('tsx'), ['src/main.ts'], path.join(root, 'api'), env],
    ['worker', bin('tsx'), ['src/jobs/triage-worker.ts'], path.join(root, 'api'), env],
    ['web', bin('vite'), ['--host', '0.0.0.0', '--port', String(webPort), '--strictPort'], path.join(root, 'web'), { ...env, VITE_API_URL: `http://localhost:${apiPort}` }],
  ]
  for (const [name, executable, args, cwd, childEnv] of services) {
    const output = openSync(path.join(logDir, `${name}.log`), 'a')
    const child = spawn(executable, args, { cwd, env: childEnv, detached: true, stdio: ['ignore', output, output], shell: process.platform === 'win32' })
    child.unref()
    state.pids[name] = child.pid
    closeSync(output)
  }
  writeFileSync(stateFile, JSON.stringify(state, null, 2))
  command(process.execPath, ['scripts/install-hooks.mjs'])
  const isAlive = () => Object.values(state.pids).every(alive)
  let healthy = false
  for (let attempt = 0; attempt < 40; attempt++) {
    if (isAlive() && await servicesRespond(state)) { healthy = true; break }
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  printState(state)
  if (!healthy) {
    stopChildren(state)
    try { compose(['down', '--remove-orphans']) } catch {}
    const details = ['api', 'worker', 'web'].map((name) => {
      try { return `${name}: ${readFileSync(path.join(logDir, `${name}.log`), 'utf8').trim().split('\n').slice(-8).join('\n')}` } catch { return `${name}: sem log` }
    }).join('\n')
    throw new Error(`API/front não iniciaram ou uma porta foi ocupada. Serviços encerrados. Consulte ${logDir}.\n${details}`)
  }
}

function stop() {
  const state = loadState()
  if (!state) { console.log('Esta cópia não tem ambiente iniciado.'); return }
  stopChildren(state)
  try { compose(['down', '--remove-orphans']) } catch {}
  writeFileSync(stateFile, JSON.stringify({ ...state, pids: {} }, null, 2))
  console.log(`Ambiente ${id} encerrado.`)
}

if (process.argv[2] === 'start') await start()
else if (process.argv[2] === 'stop') stop()
else {
  console.error('Uso: node scripts/dev.mjs <start|stop>')
  process.exitCode = 2
}
