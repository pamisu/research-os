/**
 * The transcript face of a read-only `/ros-*` command.
 *
 * A read-only command answers in the session log, and DSH paints that log as a
 * row under `conversation.chat.commandview`, keyed by command name. This card
 * occupies that key for the eight commands in `COMMAND_CARDS`: the generic card
 * would print the whole report as its collapsed summary, which in a doctor or
 * use report is eight to twelve lines.
 *
 * The collapsed face is therefore a title (the command name), one line of
 * verdict, and a line count, in the same rhythm as the tool rows above it. The
 * report itself lives behind the toggle, where it stays part of the transcript:
 * scrollable, copyable, and out of the composer.
 */
/** The command lifecycle fields this card reads; structural on purpose. */
export interface CommandRowNode {
    readonly name: string | null;
    readonly outcome: {
        readonly kind: string;
        readonly text?: string;
    } | null;
}
export interface RosCommandCardProps {
    readonly node: CommandRowNode;
}
/**
 * Render one `/ros-*` command as a collapsed row with its report behind a toggle.
 * @param props - the folded command lifecycle from the chat slot.
 * @returns the command row.
 */
export declare function RosCommandCard({ node }: RosCommandCardProps): import("react").JSX.Element;
