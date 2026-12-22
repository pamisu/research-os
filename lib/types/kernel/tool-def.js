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
const ANNOTATIONS = ['description', 'title', 'default', 'examples'];
function copyAnnotations(spec, into) {
    for (const key of ANNOTATIONS) {
        if (spec[key] !== undefined)
            into[key] = spec[key];
    }
}
/** Compile one value root; `required` is a property-level annotation only. */
function compileValue(spec) {
    if ('oneOf' in spec && spec.oneOf !== undefined) {
        const schema = { oneOf: spec.oneOf.map((branch) => compileValue(branch)) };
        copyAnnotations(spec, schema);
        return schema;
    }
    const node = spec;
    if (node.type === 'json') {
        const schema = {};
        copyAnnotations(node, schema);
        return schema;
    }
    const schema = { type: node.type };
    copyAnnotations(node, schema);
    if ('const' in node && node.const !== undefined)
        schema.const = node.const;
    if ('enum' in node && node.enum !== undefined)
        schema.enum = node.enum;
    if (node.type === 'array' && node.items !== undefined)
        schema.items = compileValue(node.items);
    if (node.type === 'object') {
        schema.additionalProperties = node.additionalProperties;
        if (node.properties !== undefined) {
            const compiled = compilePropertyMap(node.properties);
            schema.properties = compiled.properties;
            if (compiled.required !== undefined)
                schema.required = compiled.required;
        }
    }
    return schema;
}
function compilePropertyMap(spec) {
    const properties = {};
    const required = [];
    for (const [name, property] of Object.entries(spec)) {
        const { required: isRequired, ...rest } = property;
        const compiled = compileValue(rest);
        properties[name] = compiled;
        if (isRequired === true)
            required.push(name);
    }
    return required.length === 0 ? { properties } : { properties, required };
}
/** Compile the implicit-open parameter object into raw JSON Schema. */
export function parameterSchemaToJsonSchema(spec) {
    const compiled = compilePropertyMap(spec);
    return {
        type: 'object',
        properties: compiled.properties,
        ...(compiled.required === undefined ? {} : { required: compiled.required }),
    };
}
/** Describe why a value does not match its schema, in schema-walk order. */
export function violationsOf(schema, value, path) {
    const issues = [];
    const type = schema.type;
    if (type === 'object') {
        if (typeof value !== 'object' || value === null || Array.isArray(value)) {
            return [`${path} must be an object`];
        }
        const properties = (schema.properties ?? {});
        const required = (schema.required ?? []);
        for (const key of required) {
            if (!(key in value))
                issues.push(`${path}.${key} is required`);
        }
        for (const [key, node] of Object.entries(properties)) {
            if (key in value) {
                issues.push(...violationsOf(node, value[key], `${path}.${key}`));
            }
        }
        if (schema.additionalProperties === false) {
            for (const key of Object.keys(value)) {
                if (!(key in properties))
                    issues.push(`${path}.${key} is not a declared parameter`);
            }
        }
        return issues;
    }
    if (type === 'array') {
        if (!Array.isArray(value))
            return [`${path} must be an array`];
        const items = schema.items;
        if (items === undefined)
            return issues;
        value.forEach((item, index) => {
            issues.push(...violationsOf(items, item, `${path}[${String(index)}]`));
        });
        return issues;
    }
    if (type === 'string' && typeof value !== 'string')
        issues.push(`${path} must be a string`);
    if (type === 'number' && (typeof value !== 'number' || !Number.isFinite(value)))
        issues.push(`${path} must be a number`);
    if (type === 'integer' && (typeof value !== 'number' || !Number.isInteger(value)))
        issues.push(`${path} must be an integer`);
    if (type === 'boolean' && typeof value !== 'boolean')
        issues.push(`${path} must be a boolean`);
    if (type === 'null' && value !== null)
        issues.push(`${path} must be null`);
    const allowed = schema.enum;
    if (allowed !== undefined && !allowed.includes(value)) {
        issues.push(`${path} must be one of ${allowed.map((item) => JSON.stringify(item)).join(', ')}`);
    }
    if (schema.const !== undefined && schema.const !== value) {
        issues.push(`${path} must be ${JSON.stringify(schema.const)}`);
    }
    return issues;
}
/**
 * Build a registry-ready tool definition: compiled schemas, the declared
 * renderer, and strict validation of the arguments before they reach the body.
 */
export function defineTool(options) {
    const parameters = parameterSchemaToJsonSchema(options.parameters);
    const schema = compileValue(options.output.schema);
    return {
        name: options.name,
        description: options.description,
        parameters: parameters,
        output: {
            schema: schema,
            render: options.output.render,
        },
        async execute(args) {
            const issues = violationsOf(parameters, args, 'arguments');
            if (issues.length > 0) {
                throw new Error(`defineTool(${options.name}): invalid arguments: ${issues.join('; ')}`);
            }
            return await options.execute(args);
        },
    };
}
