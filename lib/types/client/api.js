const JSON_HEADERS = { 'content-type': 'application/json', accept: 'application/json' };
/** The DSH session id in this browser, when the shell has written one. */
export function currentSessionId() {
    try {
        const raw = window.localStorage.getItem('dsh.sessions.current');
        if (raw === null)
            return '';
        const value = JSON.parse(raw);
        if (value !== null && typeof value === 'object' && typeof value.sessionId === 'string') {
            return value.sessionId;
        }
        return typeof value === 'string' ? value : '';
    }
    catch {
        return '';
    }
}
async function read(response) {
    const body = await response.json();
    if (!response.ok)
        throw new Error(body.error ?? `HTTP ${String(response.status)}`);
    return body;
}
export async function apiGet(path) {
    return read(await fetch(path, { headers: { accept: 'application/json' } }));
}
export async function apiPost(path, body) {
    return read(await fetch(path, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) }));
}
export const api = {
    async workspaces() {
        const session = currentSessionId();
        return apiGet(`/research-os/workspaces${session === '' ? '' : `?session=${encodeURIComponent(session)}`}`);
    },
    async projects(workspace) {
        return apiGet(`/research-os/projects?workspace=${encodeURIComponent(workspace)}`);
    },
    async state(workspace, project) {
        return apiGet(`/research-os/state?workspace=${encodeURIComponent(workspace)}&project=${encodeURIComponent(project)}`);
    },
    async skills() {
        return apiGet('/research-os/skills');
    },
    async preview(workspace, project, path) {
        return apiGet(`/research-os/file?workspace=${encodeURIComponent(workspace)}&project=${encodeURIComponent(project)}&path=${encodeURIComponent(path)}`);
    },
    async select(workspace, project) {
        return apiPost('/research-os/select', { workspace, project });
    },
};
/** The slash command that opens the write channel for one skill. */
export function sessionCommand(skill) {
    return `/${skill} `;
}
/** Copy text, falling back to a hidden textarea when the clipboard is denied. */
export async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    }
    catch {
        // fall through
    }
    try {
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand('copy');
        area.remove();
        return ok;
    }
    catch {
        return false;
    }
}
/** Focus the chat composer so a copied short command is one paste away. */
export function focusComposer() {
    const node = document.querySelector('textarea[data-dsh-composer], textarea');
    node?.focus();
}
