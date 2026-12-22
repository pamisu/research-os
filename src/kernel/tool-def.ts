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

// The host's definition type, erased at build: only the shape is borrowed.
import type { ToolDefinition } from '@deepseek-ai/dsh-tools'

/** Annotation keywords shared by every author-facing schema node. */
export interface ValueSchemaAnnotations {
  description?: string
  title?: string
  default?: unknown
  examples?: unknown
}

/** String value schema. */
export interface StringValueSchemaSpec extends ValueSchemaAnnotations {
  type: 'string'
  enum?: readonly string[]
  const?: string
}
/** Finite JSON-number schema. */
export interface NumberValueSchemaSpec extends ValueSchemaAnnotations {
  type: 'number'
  enum?: readonly number[]
  const?: number
}
/** Integer schema. */
export interface IntegerValueSchemaSpec extends ValueSchemaAnnotations {
  type: 'integer'
  enum?: readonly number[]
  const?: number
}
/** Boolean schema. */
export interface BooleanValueSchemaSpec extends ValueSchemaAnnotations {
  type: 'boolean'
  enum?: readonly boolean[]
  const?: boolean
}
/** Null schema. */
export interface NullValueSchemaSpec extends ValueSchemaAnnotations {
  type: 'null'
  enum?: readonly null[]
  const?: null
}
/** Array schema; omitted `items` accepts any lossless JSON item. */
export interface ArrayValueSchemaSpec extends ValueSchemaAnnotations {
  type: 'array'
  items?: ValueSchemaSpec
}
/** Explicit object schema; openness is mandatory. */
export interface ObjectValueSchemaSpec extends ValueSchemaAnnotations {
  type: 'object'
  properties?: ParameterSchemaSpec
  additionalProperties: boolean
}
/** Author-only unconstrained lossless JSON node. */
export interface JsonValueSchemaSpec extends ValueSchemaAnnotations {
  type: 'json'
}
/** Exact-one union schema. */
export interface OneOfValueSchemaSpec extends ValueSchemaAnnotations {
  oneOf: readonly [ValueSchemaSpec, ValueSchemaSpec, ...ValueSchemaSpec[]]
}
/** One author-facing schema for any lossless JSON value root. */
export type ValueSchemaSpec =
  | StringValueSchemaSpec
  | NumberValueSchemaSpec
  | IntegerValueSchemaSpec
  | BooleanValueSchemaSpec
  | NullValueSchemaSpec
  | ArrayValueSchemaSpec
  | ObjectValueSchemaSpec
  | JsonValueSchemaSpec
  | OneOfValueSchemaSpec

/** One implicit parameter-root property, optionally required. */
export type ParameterPropertySpec = ValueSchemaSpec & { required?: true }

/** Tool parameter schema: an implicit open object root. */
export type ParameterSchemaSpec = Record<string, ParameterPropertySpec>

/** Raw JSON Schema node, as the tool registry stores it. */
export type JsonSchemaNode = Record<string, unknown>

const ANNOTATIONS = ['description', 'title', 'default', 'examples'] as const

function copyAnnotations(spec: ValueSchemaSpec, into: JsonSchemaNode): void {
  for (const key of ANNOTATIONS) {
    if (spec[key] !== undefined) into[key] = spec[key]
  }
}

/** Compile one value root; `required` is a property-level annotation only. */
function compileValue(spec: ValueSchemaSpec): JsonSchemaNode {
  if ('oneOf' in spec && spec.oneOf !== undefined) {
    const schema: JsonSchemaNode = { oneOf: spec.oneOf.map((branch) => compileValue(branch)) }
    copyAnnotations(spec, schema)
    return schema
  }
  const node = spec as Exclude<ValueSchemaSpec, OneOfValueSchemaSpec>
  if (node.type === 'json') {
    const schema: JsonSchemaNode = {}
    copyAnnotations(node, schema)
    return schema
  }
  const schema: JsonSchemaNode = { type: node.type }
  copyAnnotations(node, schema)
  if ('const' in node && node.const !== undefined) schema.const = node.const
  if ('enum' in node && node.enum !== undefined) schema.enum = node.enum
  if (node.type === 'array' && node.items !== undefined) schema.items = compileValue(node.items)
  if (node.type === 'object') {
    schema.additionalProperties = node.additionalProperties
    if (node.properties !== undefined) {
      const compiled = compilePropertyMap(node.properties)
      schema.properties = compiled.properties
      if (compiled.required !== undefined) schema.required = compiled.required
    }
  }
  return schema
}

function compilePropertyMap(spec: ParameterSchemaSpec): {
  properties: Record<string, JsonSchemaNode>
  required?: string[]
} {
  const properties: Record<string, JsonSchemaNode> = {}
  const required: string[] = []
  for (const [name, property] of Object.entries(spec)) {
    const { required: isRequired, ...rest } = property as ParameterPropertySpec & { required?: true }
    const compiled = compileValue(rest as ValueSchemaSpec)
    properties[name] = compiled
    if (isRequired === true) required.push(name)
  }
  return required.length === 0 ? { properties } : { properties, required }
}

/** Compile the implicit-open parameter object into raw JSON Schema. */
export function parameterSchemaToJsonSchema(spec: ParameterSchemaSpec): JsonSchemaNode {
  const compiled = compilePropertyMap(spec)
  return {
    type: 'object',
    properties: compiled.properties,
    ...(compiled.required === undefined ? {} : { required: compiled.required }),
  }
}

/** One definition's output declaration, as the registry stores it. */
export interface ToolOutput<Value> {
  schema: ValueSchemaSpec
  render: (args: unknown, value: Value) => unknown
}

/** One tool definition, as this plugin writes it. */
export interface ToolOptions<Value> {
  name: string
  description: string
  parameters: ParameterSchemaSpec
  output: ToolOutput<Value>
  execute: (args: Record<string, unknown>) => Promise<Value> | Value
}

/** Describe why a value does not match its schema, in schema-walk order. */
export function violationsOf(schema: JsonSchemaNode, value: unknown, path: string): string[] {
  const issues: string[] = []
  const type = schema.type
  if (type === 'object') {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return [`${path} must be an object`]
    }
    const properties = (schema.properties ?? {}) as Record<string, JsonSchemaNode>
    const required = (schema.required ?? []) as string[]
    for (const key of required) {
      if (!(key in (value as Record<string, unknown>))) issues.push(`${path}.${key} is required`)
    }
    for (const [key, node] of Object.entries(properties)) {
      if (key in (value as Record<string, unknown>)) {
        issues.push(...violationsOf(node, (value as Record<string, unknown>)[key], `${path}.${key}`))
      }
    }
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(value as Record<string, unknown>)) {
        if (!(key in properties)) issues.push(`${path}.${key} is not a declared parameter`)
      }
    }
    return issues
  }
  if (type === 'array') {
    if (!Array.isArray(value)) return [`${path} must be an array`]
    const items = schema.items as JsonSchemaNode | undefined
    if (items === undefined) return issues
    value.forEach((item, index) => {
      issues.push(...violationsOf(items, item, `${path}[${String(index)}]`))
    })
    return issues
  }
  if (type === 'string' && typeof value !== 'string') issues.push(`${path} must be a string`)
  if (type === 'number' && (typeof value !== 'number' || !Number.isFinite(value))) issues.push(`${path} must be a number`)
  if (type === 'integer' && (typeof value !== 'number' || !Number.isInteger(value))) issues.push(`${path} must be an integer`)
  if (type === 'boolean' && typeof value !== 'boolean') issues.push(`${path} must be a boolean`)
  if (type === 'null' && value !== null) issues.push(`${path} must be null`)
  const allowed = schema.enum as readonly unknown[] | undefined
  if (allowed !== undefined && !allowed.includes(value)) {
    issues.push(`${path} must be one of ${allowed.map((item) => JSON.stringify(item)).join(', ')}`)
  }
  if (schema.const !== undefined && schema.const !== value) {
    issues.push(`${path} must be ${JSON.stringify(schema.const)}`)
  }
  return issues
}

/**
 * Build a registry-ready tool definition: compiled schemas, the declared
 * renderer, and strict validation of the arguments before they reach the body.
 */
export function defineTool<Value>(options: ToolOptions<Value>): ToolDefinition {
  const parameters = parameterSchemaToJsonSchema(options.parameters)
  const schema = compileValue(options.output.schema)
  return {
    name: options.name,
    description: options.description,
    parameters: parameters as unknown as ToolDefinition['parameters'],
    output: {
      schema: schema as unknown as ToolDefinition['output']['schema'],
      render: options.output.render as unknown as ToolDefinition['output']['render'],
    },
    async execute(args: unknown): Promise<unknown> {
      const issues = violationsOf(parameters, args, 'arguments')
      if (issues.length > 0) {
        throw new Error(`defineTool(${options.name}): invalid arguments: ${issues.join('; ')}`)
      }
      return await options.execute(args as Record<string, unknown>)
    },
  }
}
