import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
// Check canonical paths, including a new project's existing ancestors. The
// marketplace checkout and the installed package can have arbitrary names.
export function assertResearchTarget(root) {
    for (let dir = root;; dir = dirname(dir)) {
        if (existsSync(join(dir, '.codex-plugin', 'plugin.json')) ||
            existsSync(join(dir, 'codex', '.codex-plugin', 'plugin.json')))
            throw Error('插件目录不能作为科研项目或工作区。请在科研目录操作。');
        if (dir === dirname(dir))
            return;
    }
}
