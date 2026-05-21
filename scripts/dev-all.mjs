#!/usr/bin/env node
/**
 * Run Vite frontend + Hono API together with prefixed output.
 * Usage: npm run dev:all
 */
import { spawn } from 'node:child_process'
import process from 'node:process'

const isWin = process.platform === 'win32'

const procs = [
  { name: 'api', color: '\x1b[35m', cmd: 'npx', args: ['tsx', 'watch', 'server/index.ts'] },
  { name: 'web', color: '\x1b[36m', cmd: 'npx', args: ['vite'] },
]

const children = []

const cleanup = (sig) => {
  for (const c of children) try { c.kill(sig) } catch { /* */ }
  setTimeout(() => process.exit(0), 200)
}
process.on('SIGINT', () => cleanup('SIGINT'))
process.on('SIGTERM', () => cleanup('SIGTERM'))

for (const p of procs) {
  const child = spawn(p.cmd, p.args, {
    stdio: ['inherit', 'pipe', 'pipe'],
    shell: isWin,
    env: { ...process.env, FORCE_COLOR: '1' },
  })
  children.push(child)

  const prefix = `${p.color}[${p.name}]\x1b[0m`
  const pipe = (stream, isErr) => {
    stream.setEncoding('utf-8')
    stream.on('data', (chunk) => {
      const lines = chunk.split(/\r?\n/)
      for (const line of lines) {
        if (line.trim() === '') continue
        if (isErr) process.stderr.write(`${prefix} ${line}\n`)
        else      process.stdout.write(`${prefix} ${line}\n`)
      }
    })
  }
  pipe(child.stdout, false)
  pipe(child.stderr, true)

  child.on('exit', (code) => {
    console.log(`${prefix} exited with code ${code}`)
    cleanup('SIGTERM')
  })
}
