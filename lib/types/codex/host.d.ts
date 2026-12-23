import type { AskDecision } from './confirmation.js';
export declare function runHost(directory: string, action: string, input: string, ask: AskDecision, emit: (text: string) => void, signal?: AbortSignal): Promise<void>;
