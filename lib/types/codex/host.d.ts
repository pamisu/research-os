import type { AskDecision } from './confirmation.js';
export { resumeContext } from '../kernel/resume.js';
import { type Review } from './proposal.js';
export declare function skillHint(message: string): string | undefined;
export declare function runHost(directory: string, action: string, input: string, ask: AskDecision, emit: (text: string) => void, signal?: AbortSignal, review?: Review): Promise<void>;
