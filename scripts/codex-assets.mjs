// Keep the portable package self-contained. The editable originals live at repo root.
import { cpSync } from 'node:fs'
for (const dir of ['cards', 'lexicon', 'skills/references']) {
  cpSync(dir, 'codex/' + dir.replace('skills/', ''), { recursive: true })
}
