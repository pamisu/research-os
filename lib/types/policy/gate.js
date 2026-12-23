/**
 * The write gate.
 *
 * Registered on `tools/pre-execute`, which is the registry's allow/ask/deny
 * seam: a `deny` decision is monotonic (no later listener can turn it back into
 * permission) and the registry materializes it as `Error: <reason>` with
 * `isError: true`, so the model cannot mistake a refusal for success.
 *
 * The gate covers the two ordinary bypasses of the framework channel: a direct
 * file tool call (`write`, `edit`) and a shell command that writes the same
 * file. Shell coverage is heuristic — see the README limitations. It raises
 * the cost of an accidental bypass; it does not prove one is impossible.
 */
import { realpathSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { classifyAgainst, denialText, isWorkspaceControlled, normalizeRel } from '../kernel/surface.js';
const FILE_TOOLS = new Set(['write', 'edit']);
const SHELL_TOOLS = /^(bash|pwsh|shell|terminal|exec|run_command)/;
const ALLOW = { kind: 'allow' };
function deny(reason, code, target) {
    return target === undefined ? { kind: 'deny', reason, code } : { kind: 'deny', reason, code, target };
}
function record(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
        ? value
        : {};
}
function stringField(source, ...names) {
    for (const name of names) {
        const value = source[name];
        if (typeof value === 'string' && value.trim() !== '')
            return value;
    }
    return undefined;
}
/**
 * Resolve symlinks in the longest existing prefix of a path.
 *
 * A gate that compares the lexical path misses `other/link/claims.yaml` where
 * `other/link -> ../claims`: the text never mentions `claims/`, the write does.
 * The nearest existing ancestor is enough, because a file that does not exist
 * cannot be a symlink.
 */
export function canonicalTarget(absolute) {
    let current = resolve(absolute);
    const tail = [];
    for (let depth = 0; depth < 64; depth += 1) {
        try {
            const real = realpathSync(current);
            return tail.length === 0 ? real : join(real, ...tail.slice().reverse());
        }
        catch {
            const parent = dirname(current);
            if (parent === current)
                return resolve(absolute);
            tail.push(current.slice(parent.length + 1));
            current = parent;
        }
    }
    return resolve(absolute);
}
/** Verdict for one `write`/`edit` target: project surface plus workspace metadata. */
export function inspectPath(scope, absolute) {
    const lexical = inspectLexical(scope, absolute);
    if (lexical.kind === 'deny')
        return lexical;
    const canonical = canonicalTarget(absolute);
    if (canonical === resolve(absolute))
        return lexical;
    return inspectLexical(scope, canonical);
}
/**
 * The project root a path *is*, or an ancestor of. The content patterns only
 * cover files inside a root, so `rm -rf .` in a project and `git reset --hard`
 * (no pathspec) would otherwise pass: they aim at the directory, not a member.
 */
function rootOrAncestor(roots, absolute) {
    const target = resolve(absolute);
    for (const root of roots) {
        const canonical = resolve(root.root);
        if (target === canonical)
            return root;
        if (canonical.startsWith(`${target}/`))
            return root;
    }
    return undefined;
}
function inspectLexical(scope, absolute) {
    if (scope.writeRoot && normalizeRel(relative(scope.writeRoot, absolute)) === null)
        return deny('实验写入目标必须在当前项目内。', 'ROS_CONTROLLED_SHELL', absolute);
    const whole = rootOrAncestor(scope.roots, absolute);
    if (whole !== undefined) {
        return deny(`受控面只能经框架写入：${whole.id}/（整个项目目录）\n请用 /<skill> 自然语言 发起，由 research_write_artifact 落盘。`, 'ROS_CONTROLLED_SURFACE', absolute);
    }
    const workspaceRel = normalizeRel(relative(resolve(scope.workspacePath), resolve(absolute)));
    if (workspaceRel !== null && isWorkspaceControlled(workspaceRel)) {
        return deny(denialText(workspaceRel), 'ROS_WORKSPACE_METADATA', absolute);
    }
    const verdict = classifyAgainst(scope.roots, absolute);
    if (verdict.kind === 'controlled')
        return deny(denialText(verdict.rel), 'ROS_CONTROLLED_SURFACE', absolute);
    return ALLOW;
}
// ── shell analysis ──────────────────────────────────────────────────────────
/** Verbs whose every non-flag argument is written. */
const WRITE_ALL_ARGS = new Set([
    'rm', 'rmdir', 'tee', 'truncate', 'touch', 'mkdir', 'chmod', 'chown', 'shred',
    'unlink', 'link', 'mkfifo', 'setfacl', 'ln',
    // PowerShell, lower-cased: the same verbs under different names.
    'remove-item', 'new-item', 'set-content', 'add-content', 'clear-content',
    'out-file', 'rename-item', 'set-itemproperty', 'new-itemproperty',
]);
/** Verbs whose last argument is the destination. */
const WRITE_LAST_ARG = new Set(['cp', 'rsync', 'install', 'scp', 'copy-item']);
/** Verbs that write both ends: the source is moved away, which is a deletion. */
const WRITE_BOTH_ARGS = new Set(['mv', 'move-item', 'rename']);
/**
 * `git` subcommands that rewrite tracked files (or the whole worktree). Running
 * one of them inside a project root is the same act as editing the file, so it
 * needs the same permit. Read-only and index-only subcommands stay allowed.
 */
const GIT_WRITES_WORKTREE = new Set([
    'checkout', 'restore', 'reset', 'clean', 'stash', 'rm', 'mv', 'apply', 'am',
    'cherry-pick', 'revert', 'merge', 'rebase', 'pull', 'switch', 'submodule', 'sparse-checkout',
]);
/** Verbs whose first argument is a script, not a path. */
const SCRIPT_FIRST_ARG = /^(sed|awk|perl|ruby)$/;
/** Verbs that only write with an in-place flag. */
const IN_PLACE_VERBS = /^(sed|perl|ruby|python[0-9.]*|node)$/;
const IN_PLACE_FLAG = /^-[A-Za-z]*i|^--in-place/;
/** Split a command line into simple commands at pipes, lists and newlines. */
function simpleCommands(command) {
    return command
        .split(/\|\||&&|[|;\n]/)
        .map((part) => tokenize(part))
        .filter((tokens) => tokens.length > 0);
}
/** Whitespace tokenizer that keeps quoted runs together and drops the quotes. */
function tokenize(part) {
    const tokens = [];
    let current = '';
    let quote = null;
    let started = false;
    for (const char of part) {
        if (quote !== null) {
            if (char === quote)
                quote = null;
            else
                current += char;
            continue;
        }
        if (char === '"' || char === "'") {
            quote = char;
            started = true;
            continue;
        }
        if (/\s/.test(char)) {
            if (started || current !== '')
                tokens.push(current);
            current = '';
            started = false;
            continue;
        }
        current += char;
        started = true;
    }
    if (started || current !== '')
        tokens.push(current);
    return tokens;
}
/** Strip leading env assignments and privilege wrappers to find the real verb. */
function verbOf(tokens) {
    let index = 0;
    while (index < tokens.length) {
        const token = tokens[index];
        if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(token)) {
            index += 1;
            continue;
        }
        if (token === 'sudo' || token === 'doas' || token === 'env' || token === 'command' || token === 'time') {
            index += 1;
            continue;
        }
        break;
    }
    const verb = tokens[index];
    if (verb === undefined)
        return undefined;
    return { verb: verb.split(/[\\/]/).pop() ?? verb, rest: tokens.slice(index + 1) };
}
/**
 * Drop input redirections: `< f`, `<<< x`, `0< f`. They name files that are
 * read, and treating them as write targets would refuse `tee out < in`.
 */
function withoutInputRedirects(tokens) {
    const kept = [];
    for (let index = 0; index < tokens.length; index += 1) {
        const token = tokens[index];
        const combined = /^\d?<{1,3}(.+)$/.exec(token);
        if (combined !== null)
            continue;
        if (/^\d?<{1,3}$/.test(token)) {
            index += 1;
            continue;
        }
        kept.push(token);
    }
    return kept;
}
/** Redirect targets: `>f`, `>>f`, `1>f`, `2>>f`, `>/dev/null`. */
function redirectTargets(tokens) {
    const targets = [];
    for (let index = 0; index < tokens.length; index += 1) {
        const token = tokens[index];
        // `[^>]` keeps `>>` from being read as `>` followed by a file named `>`.
        const combined = /^\d?(>>?)([^>].*)$/.exec(token);
        if (combined !== null) {
            targets.push(combined[2]);
            continue;
        }
        if (/^\d?>>?$/.test(token)) {
            const next = tokens[index + 1];
            if (next !== undefined)
                targets.push(next);
        }
    }
    return targets;
}
function argumentsOf(rest) {
    return rest.filter((token) => !token.startsWith('-'));
}
/**
 * Every path a shell command would write, as raw strings. Precision matters
 * here: flagging a read-only `cp` or a `grep` would train the caller to route
 * around the gate instead of asking for a permit.
 */
export function shellWriteTargets(command) {
    const targets = [];
    for (const raw of simpleCommands(command))
        targets.push(...segmentTargets(raw));
    return targets.filter((target) => target !== ''
        && !target.startsWith('-')
        // `/dev/null` and friends are sinks, not contract files.
        && !target.startsWith('/dev/')
        && !/^[<>|&]+$/.test(target));
}
/** Write targets of one simple command, before any path resolution. */
function segmentTargets(raw) {
    const targets = [];
    const tokens = withoutInputRedirects(raw);
    targets.push(...redirectTargets(tokens));
    const parsed = verbOf(tokens);
    if (parsed === undefined)
        return targets;
    const args = argumentsOf(parsed.rest);
    if (WRITE_ALL_ARGS.has(parsed.verb.toLowerCase())) {
        targets.push(...args);
        return targets;
    }
    if (WRITE_LAST_ARG.has(parsed.verb.toLowerCase())) {
        const last = args[args.length - 1];
        if (last !== undefined)
            targets.push(last);
        return targets;
    }
    if (WRITE_BOTH_ARGS.has(parsed.verb.toLowerCase())) {
        targets.push(...args);
        return targets;
    }
    if (parsed.verb.toLowerCase() === 'find') {
        // `find <paths> -delete` and `find <paths> -exec rm {} \;` write the paths
        // they select. The expression is not only flags: the leading arguments are
        // the roots it walks.
        if (parsed.rest.some((token) => token === '-delete')) {
            targets.push(...args.filter((token) => !token.startsWith('-') && !token.startsWith('(') && !token.startsWith('!')));
        }
        return targets;
    }
    if (parsed.verb.toLowerCase() === 'dd') {
        for (const token of parsed.rest)
            if (token.startsWith('of='))
                targets.push(token.slice(3));
        return targets;
    }
    if (IN_PLACE_VERBS.test(parsed.verb) && parsed.rest.some((token) => IN_PLACE_FLAG.test(token))) {
        targets.push(...(SCRIPT_FIRST_ARG.test(parsed.verb) ? args.slice(1) : args));
    }
    if (parsed.verb === 'git') {
        // Skip global options (`-C <dir>`, `-c k=v`, `--no-pager`) to find the verb.
        let index = 0;
        while (index < parsed.rest.length) {
            const token = parsed.rest[index];
            if (token === '-C' || token === '-c' || token === '--git-dir' || token === '--work-tree') {
                index += 2;
                continue;
            }
            if (token.startsWith('-')) {
                index += 1;
                continue;
            }
            break;
        }
        const sub = (parsed.rest[index] ?? '').toLowerCase();
        if (sub !== '' && GIT_WRITES_WORKTREE.has(sub)) {
            const rest = parsed.rest.slice(index + 1);
            const paths = rest.filter((token) => !token.startsWith('-'));
            // No pathspec means "the whole worktree", which only the caller can judge:
            // the marker is resolved against the base directory in `inspect`.
            if (paths.length === 0)
                targets.push('.');
            else
                targets.push(...paths);
        }
    }
    return targets;
}
/** The refusal when the target itself is unknown: this is not about a project. */
function unresolvedText(token) {
    return [
        `写操作的路径无法确定：${token}`,
        '它含变量、命令替换或 ~，框架不展开也不猜，所以拒绝；请把路径写成字面量，或先 echo 看它展开成什么。',
    ].join('\n');
}
const ASSIGNMENT = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/;
/**
 * A `NAME=value` token whose value is already final, or `undefined`.
 *
 * Refusing every variable would be safe but useless: `TARGET=out/; rm -rf
 * "$TARGET"` is decided entirely by the command text, and making the caller
 * rewrite it as a literal teaches the habit that actually causes accidents —
 * `rm -rf $DIR` with `DIR` empty. Values that still need expanding stay unknown.
 */
function literalAssignment(token) {
    const match = ASSIGNMENT.exec(token);
    if (match === null)
        return undefined;
    const value = match[2];
    if (value.startsWith('~') || value.includes('$') || value.includes('`'))
        return undefined;
    return { name: match[1], value };
}
/** Substitute `$NAME` / `${NAME}` from assignments seen earlier; `undefined` if any is unknown. */
function expandAssignments(token, env) {
    let out = '';
    for (let index = 0; index < token.length; index += 1) {
        const char = token[index];
        if (char !== '$') {
            out += char;
            continue;
        }
        const rest = token.slice(index + 1);
        // `$(...)`, `$1`, `$?` and a bare `$` are not ours to resolve.
        const match = /^\{([A-Za-z_][A-Za-z0-9_]*)\}/.exec(rest) ?? /^([A-Za-z_][A-Za-z0-9_]*)/.exec(rest);
        if (match === null)
            return undefined;
        const value = env.get(match[1]);
        if (value === undefined)
            return undefined;
        out += value;
        index += match[0].length;
    }
    return out;
}
/**
 * Resolve one shell path token the way the shell would. `undefined` means the
 * target is not statically known (an unset variable, command substitution, `~`),
 * which the gate refuses rather than guesses.
 */
function resolveShellPath(token, cwd, env) {
    if (token.includes('\0'))
        return undefined;
    // `~` names a home directory the command does not spell out, and a backtick
    // runs a command whose output we cannot know. Harmless sinks are filtered out
    // by `shellWriteTargets` before we get here.
    if (token.startsWith('~') || token.includes('`'))
        return undefined;
    const expanded = expandAssignments(token, env);
    if (expanded === undefined)
        return undefined;
    if (isAbsolute(expanded))
        return resolve(expanded);
    return resolve(cwd, expanded);
}
/** Inspect one tool call. Pure: the caller supplies the resolved scope. */
export function inspect(input) {
    const args = record(input.args);
    const workspacePath = resolve(input.scope.workspacePath);
    if (FILE_TOOLS.has(input.name)) {
        const raw = stringField(args, 'file_path', 'path');
        if (raw === undefined)
            return ALLOW;
        return inspectPath(input.scope, isAbsolute(raw) ? resolve(raw) : resolve(workspacePath, raw));
    }
    if (SHELL_TOOLS.test(input.name)) {
        const command = stringField(args, 'command', 'cmd', 'script');
        if (command === undefined)
            return ALLOW;
        const workdir = stringField(args, 'workdir', 'cwd', 'dir');
        const cwd = workdir === undefined
            ? workspacePath
            : isAbsolute(workdir) ? resolve(workdir) : resolve(workspacePath, workdir);
        // Walk the pipeline in order: a `cd` moves the base for the commands that
        // follow it and for nothing else. Treating every candidate directory as a
        // base at once refused `cd sub && rm -rf <dir>` for the wrong directory.
        let base = cwd;
        // Only what this command line assigns, and only for the segments after the
        // assignment — the shell would not apply it to the same command either.
        const env = new Map();
        for (const segment of simpleCommands(command)) {
            const parsed = verbOf(withoutInputRedirects(segment));
            if (parsed?.verb === 'cd') {
                const destination = argumentsOf(parsed.rest)[0];
                if (destination !== undefined) {
                    const resolved = resolveShellPath(destination, base, env);
                    if (resolved === undefined)
                        return deny(unresolvedText(destination), 'ROS_CONTROLLED_SHELL', destination);
                    base = resolved;
                }
            }
            for (const target of segmentTargets(segment)) {
                const absolute = resolveShellPath(target, base, env);
                if (absolute === undefined)
                    return deny(unresolvedText(target), 'ROS_CONTROLLED_SHELL', target);
                const verdict = inspectPath(input.scope, absolute);
                if (verdict.kind === 'deny')
                    return { ...verdict, code: 'ROS_CONTROLLED_SHELL', target: absolute };
            }
            for (const token of segment) {
                const assignment = literalAssignment(token);
                if (assignment !== undefined)
                    env.set(assignment.name, assignment.value);
            }
        }
        return ALLOW;
    }
    return ALLOW;
}
