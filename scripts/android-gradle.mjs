import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const cwd = fileURLToPath(new URL('../android/', import.meta.url))
const windows = process.platform === 'win32'
const result = spawnSync(
  windows ? 'cmd.exe' : './gradlew',
  windows ? ['/d', '/c', 'gradlew.bat', 'assembleDebug'] : ['assembleDebug'],
  { cwd, stdio: 'inherit' },
)

if (result.error) console.error(result.error.message)
process.exitCode = result.status ?? 1
