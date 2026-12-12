/**
 * Non-modal right drawer.
 *
 * It is the observation/decision plane: it never covers the chat, it never asks
 * the human to write research instructions, and every commitment button calls
 * the same kernel route the chat tool uses.
 */
export declare function Dock(): import("react").JSX.Element | null;
