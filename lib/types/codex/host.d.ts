import type { Ask } from './confirmation.js';
export declare function runHost(directory: string, action: string, input: string, ask: Ask, emit: (text: string) => void): Promise<void>;
