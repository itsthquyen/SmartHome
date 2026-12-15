import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
mkdirSync('work/backups', { recursive: true })
const time = new Date().toISOString().replace(/[^0-9]/g, '')
const db = 'restore_check_' + time
const docker = (cmd, input) =>
  execFileSync('docker', ['compose', 'exec', '-T', 'db', ...cmd], { input, maxBuffer: 512 * 1024 * 1024 })
const snapshot = docker(['pg_dump', '-Fc', '-U', 'smartnest', 'smartnest'])
const path = 'work/backups/' + db + '.dump'
writeFileSync(path, snapshot, { flag: 'wx', mode: 0o600 })
console.log('Saved', path)
if (process.argv.includes('--verify')) {
  docker(['createdb', '-U', 'smartnest', db])
  try {
    docker(['pg_restore', '--exit-on-error', '--no-owner', '-U', 'smartnest', '-d', db], readFileSync(path))
    const count = docker(['psql', '-U', 'smartnest', '-d', db, '-Atc', 'select count(*) from devices'])
      .toString()
      .trim()
    if (Number(count) < 95) throw Error('Missing devices after restore')
    console.log('Restored devices:', count)
  } finally {
    if (!/^restore_check_[0-9]+$/.test(db)) throw Error('Invalid check database')
    docker(['dropdb', '-U', 'smartnest', db])
  }
}
