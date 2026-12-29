import { runHost } from './host.js';
import { serve } from './confirmation.js';
try {
    const [directory, action, arg, ...extra] = process.argv.slice(2);
    if (directory === '--mcp' && !action)
        await serve();
    else {
        if (!directory || !['tools', 'rules', 'rule-history', 'projects', 'doctor', 'preview', 'research_state', 'research_gate', 'research_context', 'research_arxiv'].includes(action) ||
            extra.length || arg && !['tools', 'research_arxiv'].includes(action))
            throw Error('命令行仅供查询。正式操作请在 Codex 会话中使用 Research OS。');
        await runHost(directory, action, arg ?? '', async () => { throw Error('只读查询'); }, text => console.log(text));
    }
}
catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    process.exitCode = 1;
}
