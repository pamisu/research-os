/**
 * Tool definitions without a host dependency.
 *
 * A plugin installed into a DSH profile resolves only its own `node_modules`,
 * so a value import of a `@deepseek-ai/*` package would fail at load time
 * unless the plugin also installs that package's peer tree. Host tools are
 * plain objects registered through `ctx.tools.register`, so this module
 * compiles the author-facing schema DSL into the JSON Schema that registry
 * expects and keeps the argument check the host's `defineTool` would perform.
 *
 * The DSL subset is the one this plugin uses: string, number, integer,
 * boolean, null, array, object, json, and `oneOf`, each with the annotation
 * keys `description`, `title`, `default` and `examples`. A property marked
 * `required: true` is lifted into the parent's `required` list, matching the
 * host's implicit-open parameter object.
 */
import type { ToolDefinition } from '@deepseek-ai/dsh-tools';
/** Annotation keywords shared by every author-facing schema node. */
export interface ValueSchemaAnnotations {
    description?: string;
    title?: string;
    default?: unknown;
    examples?: unknown;
}
/** String value schema. */
export interface StringValueSchemaSpec extends ValueSchemaAnnotations {
    type: 'string';
    enum?: readonly string[];
    const?: string;
}
/** Finite JSON-number schema. */
export interface NumberValueSchemaSpec extends ValueSchemaAnnotations {
    type: 'number';
    enum?: readonly number[];
    const?: number;
}
/** Integer schema. */
export interface IntegerValueSchemaSpec extends ValueSchemaAnnotations {
    type: 'integer';
    enum?: readonly number[];
    const?: number;
}
/** Boolean schema. */
export interface BooleanValueSchemaSpec extends ValueSchemaAnnotations {
    type: 'boolean';
    enum?: readonly boolean[];
    const?: boolean;
}
/** Null schema. */
export interface NullValueSchemaSpec extends ValueSchemaAnnotations {
    type: 'null';
    enum?: readonly null[];
    const?: null;
}
/** Array schema; omitted `items` accepts any lossless JSON item. */
export interface ArrayValueSchemaSpec extends ValueSchemaAnnotations {
    type: 'array';
    items?: ValueSchemaSpec;
}
/** Explicit object schema; openness is mandatory. */
export interface ObjectValueSchemaSpec extends ValueSchemaAnnotations {
    type: 'object';
    properties?: ParameterSchemaSpec;
    additionalProperties: boolean;
}
/** Author-only unconstrained lossless JSON node. */
export interface JsonValueSchemaSpec extends ValueSchemaAnnotations {
    type: 'json';
}
/** Exact-one union schema. */
export interface OneOfValueSchemaSpec extends ValueSchemaAnnotations {
    oneOf: readonly [ValueSchemaSpec, ValueSchemaSpec, ...ValueSchemaSpec[]];
}
/** One author-facing schema for any lossless JSON value root. */
export type ValueSchemaSpec = StringValueSchemaSpec | NumberValueSchemaSpec | IntegerValueSchemaSpec | BooleanValueSchemaSpec | NullValueSchemaSpec | ArrayValueSchemaSpec | ObjectValueSchemaSpec | JsonValueSchemaSpec | OneOfValueSchemaSpec;
/** One implicit parameter-root property, optionally required. */
export type ParameterPropertySpec = ValueSchemaSpec & {
    required?: true;
};
/** Tool parameter schema: an implicit open object root. */
export type ParameterSchemaSpec = Record<string, ParameterPropertySpec>;
/** Raw JSON Schema node, as the tool registry stores it. */
export type JsonSchemaNode = Record<string, unknown>;
/** Compile the implicit-open parameter object into raw JSON Schema. */
export declare function parameterSchemaToJsonSchema(spec: ParameterSchemaSpec): JsonSchemaNode;
/** One definition's output declaration, as the registry stores it. */
export interface ToolOutput<Value> {
    schema: ValueSchemaSpec;
    render: (args: unknown, value: Value) => unknown;
}
/** One tool definition, as this plugin writes it. */
export interface ToolOptions<Value> {
    name: string;
    description: string;
    parameters: ParameterSchemaSpec;
    output: ToolOutput<Value>;
    execute: (args: Record<string, unknown>) => Promise<Value> | Value;
}
/** Describe why a value does not match its schema, in schema-walk order. */
export declare function violationsOf(schema: JsonSchemaNode, value: unknown, path: string): string[];
/**
 * Build a registry-ready tool definition: compiled schemas, the declared
 * renderer, and strict validation of the arguments before they reach the body.
 */
export declare function defineTool<Value>(options: ToolOptions<Value>): ToolDefinition;
