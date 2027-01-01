import { lstat, mkdir, readFile, readdir, realpath, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
// node_modules/.pnpm/js-yaml@4.3.3/node_modules/js-yaml/dist/js-yaml.mjs
function getDefaultExportFromCjs(x) {
	return x && x.__esModule && Object.prototype.hasOwnProperty.call(x, "default") ? x["default"] : x;
}
var jsYaml = {};
var loader = {};
var common = {};
var hasRequiredCommon;
function requireCommon() {
	if (hasRequiredCommon) return common;
	hasRequiredCommon = 1;
	function isNothing(subject) {
		return typeof subject === "undefined" || subject === null;
	}
	function isObject(subject) {
		return typeof subject === "object" && subject !== null;
	}
	function toArray(sequence) {
		if (Array.isArray(sequence)) return sequence;
		else if (isNothing(sequence)) return [];
		return [sequence];
	}
	function extend(target, source) {
		if (source) {
			const sourceKeys = Object.keys(source);
			for (let index = 0, length = sourceKeys.length; index < length; index += 1) {
				const key = sourceKeys[index];
				target[key] = source[key];
			}
		}
		return target;
	}
	function repeat(string, count) {
		let result = "";
		for (let cycle = 0; cycle < count; cycle += 1) result += string;
		return result;
	}
	function isNegativeZero(number) {
		return number === 0 && Number.NEGATIVE_INFINITY === 1 / number;
	}
	common.isNothing = isNothing;
	common.isObject = isObject;
	common.toArray = toArray;
	common.repeat = repeat;
	common.isNegativeZero = isNegativeZero;
	common.extend = extend;
	return common;
}
var exception;
var hasRequiredException;
function requireException() {
	if (hasRequiredException) return exception;
	hasRequiredException = 1;
	function formatError(exception2, compact) {
		let where = "";
		const message = exception2.reason || "(unknown reason)";
		if (!exception2.mark) return message;
		if (exception2.mark.name) where += "in \"" + exception2.mark.name + "\" ";
		where += "(" + (exception2.mark.line + 1) + ":" + (exception2.mark.column + 1) + ")";
		if (!compact && exception2.mark.snippet) where += "\n\n" + exception2.mark.snippet;
		return message + " " + where;
	}
	function YAMLException2(reason, mark) {
		Error.call(this);
		this.name = "YAMLException";
		this.reason = reason;
		this.mark = mark;
		this.message = formatError(this, false);
		if (Error.captureStackTrace) Error.captureStackTrace(this, this.constructor);
		else this.stack = (/* @__PURE__ */ new Error()).stack || "";
	}
	YAMLException2.prototype = Object.create(Error.prototype);
	YAMLException2.prototype.constructor = YAMLException2;
	YAMLException2.prototype.toString = function toString(compact) {
		return this.name + ": " + formatError(this, compact);
	};
	exception = YAMLException2;
	return exception;
}
var snippet;
var hasRequiredSnippet;
function requireSnippet() {
	if (hasRequiredSnippet) return snippet;
	hasRequiredSnippet = 1;
	const common2 = requireCommon();
	function getLine(buffer, lineStart, lineEnd, position, maxLineLength) {
		let head = "";
		let tail = "";
		const maxHalfLength = Math.floor(maxLineLength / 2) - 1;
		if (position - lineStart > maxHalfLength) {
			head = " ... ";
			lineStart = position - maxHalfLength + head.length;
		}
		if (lineEnd - position > maxHalfLength) {
			tail = " ...";
			lineEnd = position + maxHalfLength - tail.length;
		}
		return {
			str: head + buffer.slice(lineStart, lineEnd).replace(/\t/g, "→") + tail,
			pos: position - lineStart + head.length
		};
	}
	function padStart(string, max) {
		return common2.repeat(" ", max - string.length) + string;
	}
	function makeSnippet(mark, options) {
		options = Object.create(options || null);
		if (!mark.buffer) return null;
		if (!options.maxLength) options.maxLength = 79;
		if (typeof options.indent !== "number") options.indent = 1;
		if (typeof options.linesBefore !== "number") options.linesBefore = 3;
		if (typeof options.linesAfter !== "number") options.linesAfter = 2;
		const re = /\r?\n|\r|\0/g;
		const lineStarts = [0];
		const lineEnds = [];
		let match;
		let foundLineNo = -1;
		while (match = re.exec(mark.buffer)) {
			lineEnds.push(match.index);
			lineStarts.push(match.index + match[0].length);
			if (mark.position <= match.index && foundLineNo < 0) foundLineNo = lineStarts.length - 2;
		}
		if (foundLineNo < 0) foundLineNo = lineStarts.length - 1;
		let result = "";
		const lineNoLength = Math.min(mark.line + options.linesAfter, lineEnds.length).toString().length;
		const maxLineLength = options.maxLength - (options.indent + lineNoLength + 3);
		for (let i = 1; i <= options.linesBefore; i++) {
			if (foundLineNo - i < 0) break;
			const line2 = getLine(mark.buffer, lineStarts[foundLineNo - i], lineEnds[foundLineNo - i], mark.position - (lineStarts[foundLineNo] - lineStarts[foundLineNo - i]), maxLineLength);
			result = common2.repeat(" ", options.indent) + padStart((mark.line - i + 1).toString(), lineNoLength) + " | " + line2.str + "\n" + result;
		}
		const line = getLine(mark.buffer, lineStarts[foundLineNo], lineEnds[foundLineNo], mark.position, maxLineLength);
		result += common2.repeat(" ", options.indent) + padStart((mark.line + 1).toString(), lineNoLength) + " | " + line.str + "\n";
		result += common2.repeat("-", options.indent + lineNoLength + 3 + line.pos) + "^\n";
		for (let i = 1; i <= options.linesAfter; i++) {
			if (foundLineNo + i >= lineEnds.length) break;
			const line2 = getLine(mark.buffer, lineStarts[foundLineNo + i], lineEnds[foundLineNo + i], mark.position - (lineStarts[foundLineNo] - lineStarts[foundLineNo + i]), maxLineLength);
			result += common2.repeat(" ", options.indent) + padStart((mark.line + i + 1).toString(), lineNoLength) + " | " + line2.str + "\n";
		}
		return result.replace(/\n$/, "");
	}
	snippet = makeSnippet;
	return snippet;
}
var type;
var hasRequiredType;
function requireType() {
	if (hasRequiredType) return type;
	hasRequiredType = 1;
	const YAMLException2 = requireException();
	const TYPE_CONSTRUCTOR_OPTIONS = [
		"kind",
		"multi",
		"resolve",
		"construct",
		"instanceOf",
		"predicate",
		"represent",
		"representName",
		"defaultStyle",
		"styleAliases"
	];
	const YAML_NODE_KINDS = [
		"scalar",
		"sequence",
		"mapping"
	];
	function compileStyleAliases(map2) {
		const result = {};
		if (map2 !== null) Object.keys(map2).forEach(function(style) {
			map2[style].forEach(function(alias) {
				result[String(alias)] = style;
			});
		});
		return result;
	}
	function Type2(tag, options) {
		options = options || {};
		Object.keys(options).forEach(function(name) {
			if (TYPE_CONSTRUCTOR_OPTIONS.indexOf(name) === -1) throw new YAMLException2("Unknown option \"" + name + "\" is met in definition of \"" + tag + "\" YAML type.");
		});
		this.options = options;
		this.tag = tag;
		this.kind = options["kind"] || null;
		this.resolve = options["resolve"] || function() {
			return true;
		};
		this.construct = options["construct"] || function(data) {
			return data;
		};
		this.instanceOf = options["instanceOf"] || null;
		this.predicate = options["predicate"] || null;
		this.represent = options["represent"] || null;
		this.representName = options["representName"] || null;
		this.defaultStyle = options["defaultStyle"] || null;
		this.multi = options["multi"] || false;
		this.styleAliases = compileStyleAliases(options["styleAliases"] || null);
		if (YAML_NODE_KINDS.indexOf(this.kind) === -1) throw new YAMLException2("Unknown kind \"" + this.kind + "\" is specified for \"" + tag + "\" YAML type.");
	}
	type = Type2;
	return type;
}
var schema;
var hasRequiredSchema;
function requireSchema() {
	if (hasRequiredSchema) return schema;
	hasRequiredSchema = 1;
	const YAMLException2 = requireException();
	const Type2 = requireType();
	function compileList(schema2, name) {
		const result = [];
		schema2[name].forEach(function(currentType) {
			let newIndex = result.length;
			result.forEach(function(previousType, previousIndex) {
				if (previousType.tag === currentType.tag && previousType.kind === currentType.kind && previousType.multi === currentType.multi) newIndex = previousIndex;
			});
			result[newIndex] = currentType;
		});
		return result;
	}
	function compileMap() {
		const result = {
			scalar: {},
			sequence: {},
			mapping: {},
			fallback: {},
			multi: {
				scalar: [],
				sequence: [],
				mapping: [],
				fallback: []
			}
		};
		function collectType(type2) {
			if (type2.multi) {
				result.multi[type2.kind].push(type2);
				result.multi["fallback"].push(type2);
			} else result[type2.kind][type2.tag] = result["fallback"][type2.tag] = type2;
		}
		for (let index = 0, length = arguments.length; index < length; index += 1) arguments[index].forEach(collectType);
		return result;
	}
	function Schema2(definition) {
		return this.extend(definition);
	}
	Schema2.prototype.extend = function extend(definition) {
		let implicit = [];
		let explicit = [];
		if (definition instanceof Type2) explicit.push(definition);
		else if (Array.isArray(definition)) explicit = explicit.concat(definition);
		else if (definition && (Array.isArray(definition.implicit) || Array.isArray(definition.explicit))) {
			if (definition.implicit) implicit = implicit.concat(definition.implicit);
			if (definition.explicit) explicit = explicit.concat(definition.explicit);
		} else throw new YAMLException2("Schema.extend argument should be a Type, [ Type ], or a schema definition ({ implicit: [...], explicit: [...] })");
		implicit.forEach(function(type2) {
			if (!(type2 instanceof Type2)) throw new YAMLException2("Specified list of YAML types (or a single Type object) contains a non-Type object.");
			if (type2.loadKind && type2.loadKind !== "scalar") throw new YAMLException2("There is a non-scalar type in the implicit list of a schema. Implicit resolving of such types is not supported.");
			if (type2.multi) throw new YAMLException2("There is a multi type in the implicit list of a schema. Multi tags can only be listed as explicit.");
		});
		explicit.forEach(function(type2) {
			if (!(type2 instanceof Type2)) throw new YAMLException2("Specified list of YAML types (or a single Type object) contains a non-Type object.");
		});
		const result = Object.create(Schema2.prototype);
		result.implicit = (this.implicit || []).concat(implicit);
		result.explicit = (this.explicit || []).concat(explicit);
		result.compiledImplicit = compileList(result, "implicit");
		result.compiledExplicit = compileList(result, "explicit");
		result.compiledTypeMap = compileMap(result.compiledImplicit, result.compiledExplicit);
		return result;
	};
	schema = Schema2;
	return schema;
}
var str;
var hasRequiredStr;
function requireStr() {
	if (hasRequiredStr) return str;
	hasRequiredStr = 1;
	str = new (requireType())("tag:yaml.org,2002:str", {
		kind: "scalar",
		construct: function(data) {
			return data !== null ? data : "";
		}
	});
	return str;
}
var seq;
var hasRequiredSeq;
function requireSeq() {
	if (hasRequiredSeq) return seq;
	hasRequiredSeq = 1;
	seq = new (requireType())("tag:yaml.org,2002:seq", {
		kind: "sequence",
		construct: function(data) {
			return data !== null ? data : [];
		}
	});
	return seq;
}
var map;
var hasRequiredMap;
function requireMap() {
	if (hasRequiredMap) return map;
	hasRequiredMap = 1;
	map = new (requireType())("tag:yaml.org,2002:map", {
		kind: "mapping",
		construct: function(data) {
			return data !== null ? data : {};
		}
	});
	return map;
}
var failsafe;
var hasRequiredFailsafe;
function requireFailsafe() {
	if (hasRequiredFailsafe) return failsafe;
	hasRequiredFailsafe = 1;
	failsafe = new (requireSchema())({ explicit: [
		requireStr(),
		requireSeq(),
		requireMap()
	] });
	return failsafe;
}
var _null;
var hasRequired_null;
function require_null() {
	if (hasRequired_null) return _null;
	hasRequired_null = 1;
	const Type2 = requireType();
	function resolveYamlNull(data) {
		if (data === null) return true;
		const max = data.length;
		return max === 1 && data === "~" || max === 4 && (data === "null" || data === "Null" || data === "NULL");
	}
	function constructYamlNull() {
		return null;
	}
	function isNull(object) {
		return object === null;
	}
	_null = new Type2("tag:yaml.org,2002:null", {
		kind: "scalar",
		resolve: resolveYamlNull,
		construct: constructYamlNull,
		predicate: isNull,
		represent: {
			canonical: function() {
				return "~";
			},
			lowercase: function() {
				return "null";
			},
			uppercase: function() {
				return "NULL";
			},
			camelcase: function() {
				return "Null";
			},
			empty: function() {
				return "";
			}
		},
		defaultStyle: "lowercase"
	});
	return _null;
}
var bool;
var hasRequiredBool;
function requireBool() {
	if (hasRequiredBool) return bool;
	hasRequiredBool = 1;
	const Type2 = requireType();
	function resolveYamlBoolean(data) {
		if (data === null) return false;
		const max = data.length;
		return max === 4 && (data === "true" || data === "True" || data === "TRUE") || max === 5 && (data === "false" || data === "False" || data === "FALSE");
	}
	function constructYamlBoolean(data) {
		return data === "true" || data === "True" || data === "TRUE";
	}
	function isBoolean(object) {
		return Object.prototype.toString.call(object) === "[object Boolean]";
	}
	bool = new Type2("tag:yaml.org,2002:bool", {
		kind: "scalar",
		resolve: resolveYamlBoolean,
		construct: constructYamlBoolean,
		predicate: isBoolean,
		represent: {
			lowercase: function(object) {
				return object ? "true" : "false";
			},
			uppercase: function(object) {
				return object ? "TRUE" : "FALSE";
			},
			camelcase: function(object) {
				return object ? "True" : "False";
			}
		},
		defaultStyle: "lowercase"
	});
	return bool;
}
var int;
var hasRequiredInt;
function requireInt() {
	if (hasRequiredInt) return int;
	hasRequiredInt = 1;
	const common2 = requireCommon();
	const Type2 = requireType();
	function isHexCode(c) {
		return c >= 48 && c <= 57 || c >= 65 && c <= 70 || c >= 97 && c <= 102;
	}
	function isOctCode(c) {
		return c >= 48 && c <= 55;
	}
	function isDecCode(c) {
		return c >= 48 && c <= 57;
	}
	function resolveYamlInteger(data) {
		if (data === null) return false;
		const max = data.length;
		let index = 0;
		let hasDigits = false;
		if (!max) return false;
		let ch = data[index];
		if (ch === "-" || ch === "+") ch = data[++index];
		if (ch === "0") {
			if (index + 1 === max) return true;
			ch = data[++index];
			if (ch === "b") {
				index++;
				for (; index < max; index++) {
					ch = data[index];
					if (ch !== "0" && ch !== "1") return false;
					hasDigits = true;
				}
				return hasDigits && isFinite(parseYamlInteger(data));
			}
			if (ch === "x") {
				index++;
				for (; index < max; index++) {
					if (!isHexCode(data.charCodeAt(index))) return false;
					hasDigits = true;
				}
				return hasDigits && isFinite(parseYamlInteger(data));
			}
			if (ch === "o") {
				index++;
				for (; index < max; index++) {
					if (!isOctCode(data.charCodeAt(index))) return false;
					hasDigits = true;
				}
				return hasDigits && isFinite(parseYamlInteger(data));
			}
		}
		for (; index < max; index++) {
			if (!isDecCode(data.charCodeAt(index))) return false;
			hasDigits = true;
		}
		if (!hasDigits) return false;
		return isFinite(parseYamlInteger(data));
	}
	function parseYamlInteger(data) {
		let value = data;
		let sign = 1;
		let ch = value[0];
		if (ch === "-" || ch === "+") {
			if (ch === "-") sign = -1;
			value = value.slice(1);
			ch = value[0];
		}
		if (value === "0") return 0;
		if (ch === "0") {
			if (value[1] === "b") return sign * parseInt(value.slice(2), 2);
			if (value[1] === "x") return sign * parseInt(value.slice(2), 16);
			if (value[1] === "o") return sign * parseInt(value.slice(2), 8);
		}
		return sign * parseInt(value, 10);
	}
	function constructYamlInteger(data) {
		return parseYamlInteger(data);
	}
	function isInteger(object) {
		return Object.prototype.toString.call(object) === "[object Number]" && object % 1 === 0 && !common2.isNegativeZero(object);
	}
	int = new Type2("tag:yaml.org,2002:int", {
		kind: "scalar",
		resolve: resolveYamlInteger,
		construct: constructYamlInteger,
		predicate: isInteger,
		represent: {
			binary: function(obj) {
				return obj >= 0 ? "0b" + obj.toString(2) : "-0b" + obj.toString(2).slice(1);
			},
			octal: function(obj) {
				return obj >= 0 ? "0o" + obj.toString(8) : "-0o" + obj.toString(8).slice(1);
			},
			decimal: function(obj) {
				return obj.toString(10);
			},
			hexadecimal: function(obj) {
				return obj >= 0 ? "0x" + obj.toString(16).toUpperCase() : "-0x" + obj.toString(16).toUpperCase().slice(1);
			}
		},
		defaultStyle: "decimal",
		styleAliases: {
			binary: [2, "bin"],
			octal: [8, "oct"],
			decimal: [10, "dec"],
			hexadecimal: [16, "hex"]
		}
	});
	return int;
}
var float;
var hasRequiredFloat;
function requireFloat() {
	if (hasRequiredFloat) return float;
	hasRequiredFloat = 1;
	const common2 = requireCommon();
	const Type2 = requireType();
	const YAML_FLOAT_PATTERN = /* @__PURE__ */ new RegExp("^(?:[-+]?(?:[0-9]+)(?:\\.[0-9]*)?(?:[eE][-+]?[0-9]+)?|\\.[0-9]+(?:[eE][-+]?[0-9]+)?|[-+]?\\.(?:inf|Inf|INF)|\\.(?:nan|NaN|NAN))$");
	const YAML_FLOAT_SPECIAL_PATTERN = /* @__PURE__ */ new RegExp("^(?:[-+]?\\.(?:inf|Inf|INF)|\\.(?:nan|NaN|NAN))$");
	function resolveYamlFloat(data) {
		if (data === null) return false;
		if (!YAML_FLOAT_PATTERN.test(data)) return false;
		if (isFinite(parseFloat(data, 10))) return true;
		return YAML_FLOAT_SPECIAL_PATTERN.test(data);
	}
	function constructYamlFloat(data) {
		let value = data.toLowerCase();
		const sign = value[0] === "-" ? -1 : 1;
		if ("+-".indexOf(value[0]) >= 0) value = value.slice(1);
		if (value === ".inf") return sign === 1 ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;
		else if (value === ".nan") return NaN;
		return sign * parseFloat(value, 10);
	}
	const SCIENTIFIC_WITHOUT_DOT = /^[-+]?[0-9]+e/;
	function representYamlFloat(object, style) {
		if (isNaN(object)) switch (style) {
			case "lowercase": return ".nan";
			case "uppercase": return ".NAN";
			case "camelcase": return ".NaN";
		}
		else if (Number.POSITIVE_INFINITY === object) switch (style) {
			case "lowercase": return ".inf";
			case "uppercase": return ".INF";
			case "camelcase": return ".Inf";
		}
		else if (Number.NEGATIVE_INFINITY === object) switch (style) {
			case "lowercase": return "-.inf";
			case "uppercase": return "-.INF";
			case "camelcase": return "-.Inf";
		}
		else if (common2.isNegativeZero(object)) return "-0.0";
		const res = object.toString(10);
		return SCIENTIFIC_WITHOUT_DOT.test(res) ? res.replace("e", ".e") : res;
	}
	function isFloat(object) {
		return Object.prototype.toString.call(object) === "[object Number]" && (object % 1 !== 0 || common2.isNegativeZero(object));
	}
	float = new Type2("tag:yaml.org,2002:float", {
		kind: "scalar",
		resolve: resolveYamlFloat,
		construct: constructYamlFloat,
		predicate: isFloat,
		represent: representYamlFloat,
		defaultStyle: "lowercase"
	});
	return float;
}
var json;
var hasRequiredJson;
function requireJson() {
	if (hasRequiredJson) return json;
	hasRequiredJson = 1;
	json = requireFailsafe().extend({ implicit: [
		require_null(),
		requireBool(),
		requireInt(),
		requireFloat()
	] });
	return json;
}
var core;
var hasRequiredCore;
function requireCore() {
	if (hasRequiredCore) return core;
	hasRequiredCore = 1;
	core = requireJson();
	return core;
}
var timestamp;
var hasRequiredTimestamp;
function requireTimestamp() {
	if (hasRequiredTimestamp) return timestamp;
	hasRequiredTimestamp = 1;
	const Type2 = requireType();
	const YAML_DATE_REGEXP = /* @__PURE__ */ new RegExp("^([0-9][0-9][0-9][0-9])-([0-9][0-9])-([0-9][0-9])$");
	const YAML_TIMESTAMP_REGEXP = /* @__PURE__ */ new RegExp("^([0-9][0-9][0-9][0-9])-([0-9][0-9]?)-([0-9][0-9]?)(?:[Tt]|[ \\t]+)([0-9][0-9]?):([0-9][0-9]):([0-9][0-9])(?:\\.([0-9]*))?(?:[ \\t]*(Z|([-+])([0-9][0-9]?)(?::([0-9][0-9]))?))?$");
	function resolveYamlTimestamp(data) {
		if (data === null) return false;
		if (YAML_DATE_REGEXP.exec(data) !== null) return true;
		if (YAML_TIMESTAMP_REGEXP.exec(data) !== null) return true;
		return false;
	}
	function constructYamlTimestamp(data) {
		let fraction = 0;
		let delta = null;
		let match = YAML_DATE_REGEXP.exec(data);
		if (match === null) match = YAML_TIMESTAMP_REGEXP.exec(data);
		if (match === null) throw new Error("Date resolve error");
		const year = +match[1];
		const month = +match[2] - 1;
		const day = +match[3];
		if (!match[4]) return new Date(Date.UTC(year, month, day));
		const hour = +match[4];
		const minute = +match[5];
		const second = +match[6];
		if (match[7]) {
			fraction = match[7].slice(0, 3);
			while (fraction.length < 3) fraction += "0";
			fraction = +fraction;
		}
		if (match[9]) {
			const tzHour = +match[10];
			const tzMinute = +(match[11] || 0);
			delta = (tzHour * 60 + tzMinute) * 6e4;
			if (match[9] === "-") delta = -delta;
		}
		const date = new Date(Date.UTC(year, month, day, hour, minute, second, fraction));
		if (delta) date.setTime(date.getTime() - delta);
		return date;
	}
	function representYamlTimestamp(object) {
		return object.toISOString();
	}
	timestamp = new Type2("tag:yaml.org,2002:timestamp", {
		kind: "scalar",
		resolve: resolveYamlTimestamp,
		construct: constructYamlTimestamp,
		instanceOf: Date,
		represent: representYamlTimestamp
	});
	return timestamp;
}
var merge;
var hasRequiredMerge;
function requireMerge() {
	if (hasRequiredMerge) return merge;
	hasRequiredMerge = 1;
	const Type2 = requireType();
	function resolveYamlMerge(data) {
		return data === "<<" || data === null;
	}
	merge = new Type2("tag:yaml.org,2002:merge", {
		kind: "scalar",
		resolve: resolveYamlMerge
	});
	return merge;
}
var binary;
var hasRequiredBinary;
function requireBinary() {
	if (hasRequiredBinary) return binary;
	hasRequiredBinary = 1;
	const Type2 = requireType();
	const BASE64_MAP = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=\n\r";
	function resolveYamlBinary(data) {
		if (data === null) return false;
		let bitlen = 0;
		const max = data.length;
		const map2 = BASE64_MAP;
		for (let idx = 0; idx < max; idx++) {
			const code = map2.indexOf(data.charAt(idx));
			if (code > 64) continue;
			if (code < 0) return false;
			bitlen += 6;
		}
		return bitlen % 8 === 0;
	}
	function constructYamlBinary(data) {
		const input = data.replace(/[\r\n=]/g, "");
		const max = input.length;
		const map2 = BASE64_MAP;
		let bits = 0;
		const result = [];
		for (let idx = 0; idx < max; idx++) {
			if (idx % 4 === 0 && idx) {
				result.push(bits >> 16 & 255);
				result.push(bits >> 8 & 255);
				result.push(bits & 255);
			}
			bits = bits << 6 | map2.indexOf(input.charAt(idx));
		}
		const tailbits = max % 4 * 6;
		if (tailbits === 0) {
			result.push(bits >> 16 & 255);
			result.push(bits >> 8 & 255);
			result.push(bits & 255);
		} else if (tailbits === 18) {
			result.push(bits >> 10 & 255);
			result.push(bits >> 2 & 255);
		} else if (tailbits === 12) result.push(bits >> 4 & 255);
		return new Uint8Array(result);
	}
	function representYamlBinary(object) {
		let result = "";
		let bits = 0;
		const max = object.length;
		const map2 = BASE64_MAP;
		for (let idx = 0; idx < max; idx++) {
			if (idx % 3 === 0 && idx) {
				result += map2[bits >> 18 & 63];
				result += map2[bits >> 12 & 63];
				result += map2[bits >> 6 & 63];
				result += map2[bits & 63];
			}
			bits = (bits << 8) + object[idx];
		}
		const tail = max % 3;
		if (tail === 0) {
			result += map2[bits >> 18 & 63];
			result += map2[bits >> 12 & 63];
			result += map2[bits >> 6 & 63];
			result += map2[bits & 63];
		} else if (tail === 2) {
			result += map2[bits >> 10 & 63];
			result += map2[bits >> 4 & 63];
			result += map2[bits << 2 & 63];
			result += map2[64];
		} else if (tail === 1) {
			result += map2[bits >> 2 & 63];
			result += map2[bits << 4 & 63];
			result += map2[64];
			result += map2[64];
		}
		return result;
	}
	function isBinary(obj) {
		return Object.prototype.toString.call(obj) === "[object Uint8Array]";
	}
	binary = new Type2("tag:yaml.org,2002:binary", {
		kind: "scalar",
		resolve: resolveYamlBinary,
		construct: constructYamlBinary,
		predicate: isBinary,
		represent: representYamlBinary
	});
	return binary;
}
var omap;
var hasRequiredOmap;
function requireOmap() {
	if (hasRequiredOmap) return omap;
	hasRequiredOmap = 1;
	const Type2 = requireType();
	const _hasOwnProperty = Object.prototype.hasOwnProperty;
	const _toString = Object.prototype.toString;
	function resolveYamlOmap(data) {
		if (data === null) return true;
		const objectKeys = {};
		const object = data;
		for (let index = 0, length = object.length; index < length; index += 1) {
			const pair = object[index];
			let pairHasKey = false;
			if (_toString.call(pair) !== "[object Object]") return false;
			let pairKey;
			for (pairKey in pair) if (_hasOwnProperty.call(pair, pairKey)) {
				if (!pairHasKey) pairHasKey = true;
				else return false;
			}
			if (!pairHasKey) return false;
			if (_hasOwnProperty.call(objectKeys, pairKey)) return false;
			Object.defineProperty(objectKeys, pairKey, { value: true });
		}
		return true;
	}
	function constructYamlOmap(data) {
		return data !== null ? data : [];
	}
	omap = new Type2("tag:yaml.org,2002:omap", {
		kind: "sequence",
		resolve: resolveYamlOmap,
		construct: constructYamlOmap
	});
	return omap;
}
var pairs;
var hasRequiredPairs;
function requirePairs() {
	if (hasRequiredPairs) return pairs;
	hasRequiredPairs = 1;
	const Type2 = requireType();
	const _toString = Object.prototype.toString;
	function resolveYamlPairs(data) {
		if (data === null) return true;
		const object = data;
		const result = new Array(object.length);
		for (let index = 0, length = object.length; index < length; index += 1) {
			const pair = object[index];
			if (_toString.call(pair) !== "[object Object]") return false;
			const keys = Object.keys(pair);
			if (keys.length !== 1) return false;
			result[index] = [keys[0], pair[keys[0]]];
		}
		return true;
	}
	function constructYamlPairs(data) {
		if (data === null) return [];
		const object = data;
		const result = new Array(object.length);
		for (let index = 0, length = object.length; index < length; index += 1) {
			const pair = object[index];
			const keys = Object.keys(pair);
			result[index] = [keys[0], pair[keys[0]]];
		}
		return result;
	}
	pairs = new Type2("tag:yaml.org,2002:pairs", {
		kind: "sequence",
		resolve: resolveYamlPairs,
		construct: constructYamlPairs
	});
	return pairs;
}
var set;
var hasRequiredSet;
function requireSet() {
	if (hasRequiredSet) return set;
	hasRequiredSet = 1;
	const Type2 = requireType();
	const _hasOwnProperty = Object.prototype.hasOwnProperty;
	function resolveYamlSet(data) {
		if (data === null) return true;
		const object = data;
		for (const key in object) if (_hasOwnProperty.call(object, key)) {
			if (object[key] !== null) return false;
		}
		return true;
	}
	function constructYamlSet(data) {
		return data !== null ? data : {};
	}
	set = new Type2("tag:yaml.org,2002:set", {
		kind: "mapping",
		resolve: resolveYamlSet,
		construct: constructYamlSet
	});
	return set;
}
var _default;
var hasRequired_default;
function require_default() {
	if (hasRequired_default) return _default;
	hasRequired_default = 1;
	_default = requireCore().extend({
		implicit: [requireTimestamp(), requireMerge()],
		explicit: [
			requireBinary(),
			requireOmap(),
			requirePairs(),
			requireSet()
		]
	});
	return _default;
}
var hasRequiredLoader;
function requireLoader() {
	if (hasRequiredLoader) return loader;
	hasRequiredLoader = 1;
	const common2 = requireCommon();
	const YAMLException2 = requireException();
	const makeSnippet = requireSnippet();
	const DEFAULT_SCHEMA2 = require_default();
	const _hasOwnProperty = Object.prototype.hasOwnProperty;
	const CONTEXT_FLOW_IN = 1;
	const CONTEXT_FLOW_OUT = 2;
	const CONTEXT_BLOCK_IN = 3;
	const CONTEXT_BLOCK_OUT = 4;
	const CHOMPING_CLIP = 1;
	const CHOMPING_STRIP = 2;
	const CHOMPING_KEEP = 3;
	const MAX_SEQ_KEY_ITEMS = 20;
	const MAX_SEQ_KEY_LENGTH = 256;
	const PATTERN_NON_PRINTABLE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x84\x86-\x9F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF]/;
	const PATTERN_NON_ASCII_LINE_BREAKS = /[\x85\u2028\u2029]/;
	const PATTERN_FLOW_INDICATORS = /[,\[\]{}]/;
	const PATTERN_TAG_HANDLE = /^(?:!|!!|![0-9A-Za-z-]+!)$/;
	const PATTERN_TAG_URI = /^(?:!|[^,\[\]{}])(?:%[0-9a-f]{2}|[0-9a-z\-#;/?:@&=+$,_.!~*'()\[\]])*$/i;
	function _class(obj) {
		return Object.prototype.toString.call(obj);
	}
	function isEol(c) {
		return c === 10 || c === 13;
	}
	function isWhiteSpace(c) {
		return c === 9 || c === 32;
	}
	function isWsOrEol(c) {
		return c === 9 || c === 32 || c === 10 || c === 13;
	}
	function isFlowIndicator(c) {
		return c === 44 || c === 91 || c === 93 || c === 123 || c === 125;
	}
	function fromHexCode(c) {
		if (c >= 48 && c <= 57) return c - 48;
		const lc = c | 32;
		if (lc >= 97 && lc <= 102) return lc - 97 + 10;
		return -1;
	}
	function escapedHexLen(c) {
		if (c === 120) return 2;
		if (c === 117) return 4;
		if (c === 85) return 8;
		return 0;
	}
	function fromDecimalCode(c) {
		if (c >= 48 && c <= 57) return c - 48;
		return -1;
	}
	function simpleEscapeSequence(c) {
		switch (c) {
			case 48: return "\0";
			case 97: return "\x07";
			case 98: return "\b";
			case 116: return "	";
			case 9: return "	";
			case 110: return "\n";
			case 118: return "\v";
			case 102: return "\f";
			case 114: return "\r";
			case 101: return "\x1B";
			case 32: return " ";
			case 34: return "\"";
			case 47: return "/";
			case 92: return "\\";
			case 78: return "";
			case 95: return "\xA0";
			case 76: return "\u2028";
			case 80: return "\u2029";
			default: return "";
		}
	}
	function charFromCodepoint(c) {
		if (c <= 65535) return String.fromCharCode(c);
		return String.fromCharCode((c - 65536 >> 10) + 55296, (c - 65536 & 1023) + 56320);
	}
	function setProperty(object, key, value) {
		if (key === "__proto__") Object.defineProperty(object, key, {
			configurable: true,
			enumerable: true,
			writable: true,
			value
		});
		else object[key] = value;
	}
	const simpleEscapeCheck = new Array(256);
	const simpleEscapeMap = new Array(256);
	for (let i = 0; i < 256; i++) {
		simpleEscapeCheck[i] = simpleEscapeSequence(i) ? 1 : 0;
		simpleEscapeMap[i] = simpleEscapeSequence(i);
	}
	function State(input, options) {
		this.input = input;
		this.filename = options["filename"] || null;
		this.schema = options["schema"] || DEFAULT_SCHEMA2;
		this.onWarning = options["onWarning"] || null;
		this.legacy = options["legacy"] || false;
		this.json = options["json"] || false;
		this.listener = options["listener"] || null;
		this.maxDepth = typeof options["maxDepth"] === "number" ? options["maxDepth"] : 100;
		this.maxTotalMergeKeys = typeof options["maxTotalMergeKeys"] === "number" ? options["maxTotalMergeKeys"] : 1e4;
		this.implicitTypes = this.schema.compiledImplicit;
		this.typeMap = this.schema.compiledTypeMap;
		this.length = input.length;
		this.position = 0;
		this.line = 0;
		this.lineStart = 0;
		this.lineIndent = 0;
		this.depth = 0;
		this.totalMergeKeys = 0;
		this.firstTabInLine = -1;
		this.documents = [];
		this.anchorMapTransactions = [];
	}
	function generateError(state, message) {
		const mark = {
			name: state.filename,
			buffer: state.input.slice(0, -1),
			position: state.position,
			line: state.line,
			column: state.position - state.lineStart
		};
		mark.snippet = makeSnippet(mark);
		return new YAMLException2(message, mark);
	}
	function throwError(state, message) {
		throw generateError(state, message);
	}
	function throwWarning(state, message) {
		if (state.onWarning) state.onWarning.call(null, generateError(state, message));
	}
	function storeAnchor(state, name, value) {
		const transactions = state.anchorMapTransactions;
		if (transactions.length !== 0) {
			const transaction = transactions[transactions.length - 1];
			if (!_hasOwnProperty.call(transaction, name)) transaction[name] = {
				existed: _hasOwnProperty.call(state.anchorMap, name),
				value: state.anchorMap[name]
			};
		}
		state.anchorMap[name] = value;
	}
	function beginAnchorTransaction(state) {
		state.anchorMapTransactions.push(/* @__PURE__ */ Object.create(null));
	}
	function commitAnchorTransaction(state) {
		const transaction = state.anchorMapTransactions.pop();
		const transactions = state.anchorMapTransactions;
		if (transactions.length === 0) return;
		const parent = transactions[transactions.length - 1];
		const names = Object.keys(transaction);
		for (let index = 0, length = names.length; index < length; index += 1) {
			const name = names[index];
			if (!_hasOwnProperty.call(parent, name)) parent[name] = transaction[name];
		}
	}
	function rollbackAnchorTransaction(state) {
		const transaction = state.anchorMapTransactions.pop();
		const names = Object.keys(transaction);
		for (let index = names.length - 1; index >= 0; index -= 1) {
			const entry = transaction[names[index]];
			if (entry.existed) state.anchorMap[names[index]] = entry.value;
			else delete state.anchorMap[names[index]];
		}
	}
	function snapshotState(state) {
		return {
			position: state.position,
			line: state.line,
			lineStart: state.lineStart,
			lineIndent: state.lineIndent,
			firstTabInLine: state.firstTabInLine,
			tag: state.tag,
			anchor: state.anchor,
			kind: state.kind,
			result: state.result
		};
	}
	function restoreState(state, snapshot) {
		state.position = snapshot.position;
		state.line = snapshot.line;
		state.lineStart = snapshot.lineStart;
		state.lineIndent = snapshot.lineIndent;
		state.firstTabInLine = snapshot.firstTabInLine;
		state.tag = snapshot.tag;
		state.anchor = snapshot.anchor;
		state.kind = snapshot.kind;
		state.result = snapshot.result;
	}
	const directiveHandlers = {
		YAML: function handleYamlDirective(state, name, args) {
			if (state.version !== null) throwError(state, "duplication of %YAML directive");
			if (args.length !== 1) throwError(state, "YAML directive accepts exactly one argument");
			const match = /^([0-9]+)\.([0-9]+)$/.exec(args[0]);
			if (match === null) throwError(state, "ill-formed argument of the YAML directive");
			const major = parseInt(match[1], 10);
			const minor = parseInt(match[2], 10);
			if (major !== 1) throwError(state, "unacceptable YAML version of the document");
			state.version = args[0];
			state.checkLineBreaks = minor < 2;
			if (minor !== 1 && minor !== 2) throwWarning(state, "unsupported YAML version of the document");
		},
		TAG: function handleTagDirective(state, name, args) {
			let prefix;
			if (args.length !== 2) throwError(state, "TAG directive accepts exactly two arguments");
			const handle = args[0];
			prefix = args[1];
			if (!PATTERN_TAG_HANDLE.test(handle)) throwError(state, "ill-formed tag handle (first argument) of the TAG directive");
			if (_hasOwnProperty.call(state.tagMap, handle)) throwError(state, "there is a previously declared suffix for \"" + handle + "\" tag handle");
			if (!PATTERN_TAG_URI.test(prefix)) throwError(state, "ill-formed tag prefix (second argument) of the TAG directive");
			try {
				prefix = decodeURIComponent(prefix);
			} catch (err) {
				throwError(state, "tag prefix is malformed: " + prefix);
			}
			state.tagMap[handle] = prefix;
		}
	};
	function captureSegment(state, start, end, checkJson) {
		if (start < end) {
			const _result = state.input.slice(start, end);
			if (checkJson) for (let _position = 0, _length = _result.length; _position < _length; _position += 1) {
				const _character = _result.charCodeAt(_position);
				if (!(_character === 9 || _character >= 32 && _character <= 1114111)) throwError(state, "expected valid JSON character");
			}
			else if (PATTERN_NON_PRINTABLE.test(_result)) throwError(state, "the stream contains non-printable characters");
			state.result += _result;
		}
	}
	function chargeMergeWork(state) {
		state.totalMergeKeys++;
		if (state.maxTotalMergeKeys !== -1 && state.totalMergeKeys > state.maxTotalMergeKeys) throwError(state, "merge keys exceeded maxTotalMergeKeys (" + state.maxTotalMergeKeys + ")");
	}
	function mergeMappings(state, destination, source, overridableKeys) {
		if (!common2.isObject(source)) throwError(state, "cannot merge mappings; the provided source object is unacceptable");
		chargeMergeWork(state);
		const sourceKeys = Object.keys(source);
		for (let index = 0, quantity = sourceKeys.length; index < quantity; index += 1) {
			const key = sourceKeys[index];
			chargeMergeWork(state);
			if (!_hasOwnProperty.call(destination, key)) {
				setProperty(destination, key, source[key]);
				overridableKeys[key] = true;
			}
		}
	}
	function normalizeKey(key) {
		if (Array.isArray(key)) {
			let result = "";
			for (let index = 0; index < key.length; index++) {
				if (index === MAX_SEQ_KEY_ITEMS || result.length === MAX_SEQ_KEY_LENGTH) return result + "...";
				let item = key[index];
				if (Array.isArray(item)) return null;
				if (index > 0) result += ",";
				const remaining = MAX_SEQ_KEY_LENGTH - result.length;
				if (item === null || item === void 0) item = "";
				else if (typeof item === "object") {
					const cls = _class(item);
					if (cls === "[object Object]") item = "[object Object]";
					else if (cls === "[object Uint8Array]") item = "[Binary]";
				}
				const part = String(item);
				if (part.length > remaining) return result + part.slice(0, remaining) + "...";
				result += part;
			}
			return result;
		}
		if (typeof key === "object" && key !== null) {
			const cls = _class(key);
			if (cls === "[object Object]") return "[object Object]";
			if (cls === "[object Uint8Array]") return null;
		}
		return String(key);
	}
	function storeMappingPair(state, _result, overridableKeys, keyTag, keyNode, valueNode, startLine, startLineStart, startPos) {
		const normalizedKey = normalizeKey(keyNode);
		if (normalizedKey === null) throwError(state, Array.isArray(keyNode) ? "nested arrays are not supported inside keys" : "binary keys are not supported");
		keyNode = normalizedKey;
		if (_result === null) _result = {};
		if (keyTag === "tag:yaml.org,2002:merge") {
			if (Array.isArray(valueNode)) {
				if (valueNode.length > 100) throwError(state, "abnormal merge sequence size");
				for (let index = 0, quantity = valueNode.length; index < quantity; index += 1) mergeMappings(state, _result, valueNode[index], overridableKeys);
			} else mergeMappings(state, _result, valueNode, overridableKeys);
		} else {
			if (!state.json && !_hasOwnProperty.call(overridableKeys, keyNode) && _hasOwnProperty.call(_result, keyNode)) {
				state.line = startLine || state.line;
				state.lineStart = startLineStart || state.lineStart;
				state.position = startPos || state.position;
				throwError(state, "duplicated mapping key");
			}
			setProperty(_result, keyNode, valueNode);
			delete overridableKeys[keyNode];
		}
		return _result;
	}
	function readLineBreak(state) {
		const ch = state.input.charCodeAt(state.position);
		if (ch === 10) state.position++;
		else if (ch === 13) {
			state.position++;
			if (state.input.charCodeAt(state.position) === 10) state.position++;
		} else throwError(state, "a line break is expected");
		state.line += 1;
		state.lineStart = state.position;
		state.firstTabInLine = -1;
	}
	function skipSeparationSpace(state, allowComments, checkIndent) {
		let lineBreaks = 0;
		let ch = state.input.charCodeAt(state.position);
		while (ch !== 0) {
			while (isWhiteSpace(ch)) {
				if (ch === 9 && state.firstTabInLine === -1) state.firstTabInLine = state.position;
				ch = state.input.charCodeAt(++state.position);
			}
			if (allowComments && ch === 35) do
				ch = state.input.charCodeAt(++state.position);
			while (ch !== 10 && ch !== 13 && ch !== 0);
			if (isEol(ch)) {
				readLineBreak(state);
				ch = state.input.charCodeAt(state.position);
				lineBreaks++;
				state.lineIndent = 0;
				while (ch === 32) {
					state.lineIndent++;
					ch = state.input.charCodeAt(++state.position);
				}
			} else break;
		}
		if (checkIndent !== -1 && lineBreaks !== 0 && state.lineIndent < checkIndent) throwWarning(state, "deficient indentation");
		return lineBreaks;
	}
	function testDocumentSeparator(state) {
		let _position = state.position;
		let ch = state.input.charCodeAt(_position);
		if ((ch === 45 || ch === 46) && ch === state.input.charCodeAt(_position + 1) && ch === state.input.charCodeAt(_position + 2)) {
			_position += 3;
			ch = state.input.charCodeAt(_position);
			if (ch === 0 || isWsOrEol(ch)) return true;
		}
		return false;
	}
	function writeFoldedLines(state, count) {
		if (count === 1) state.result += " ";
		else if (count > 1) state.result += common2.repeat("\n", count - 1);
	}
	function readPlainScalar(state, nodeIndent, withinFlowCollection) {
		let captureStart;
		let captureEnd;
		let hasPendingContent;
		let _line;
		let _lineStart;
		let _lineIndent;
		const _kind = state.kind;
		const _result = state.result;
		let ch = state.input.charCodeAt(state.position);
		if (isWsOrEol(ch) || isFlowIndicator(ch) || ch === 35 || ch === 38 || ch === 42 || ch === 33 || ch === 124 || ch === 62 || ch === 39 || ch === 34 || ch === 37 || ch === 64 || ch === 96) return false;
		if (ch === 63 || ch === 45) {
			const following = state.input.charCodeAt(state.position + 1);
			if (isWsOrEol(following) || withinFlowCollection && isFlowIndicator(following)) return false;
		}
		state.kind = "scalar";
		state.result = "";
		captureStart = captureEnd = state.position;
		hasPendingContent = false;
		while (ch !== 0) {
			if (ch === 58) {
				const following = state.input.charCodeAt(state.position + 1);
				if (isWsOrEol(following) || withinFlowCollection && isFlowIndicator(following)) break;
			} else if (ch === 35) {
				if (isWsOrEol(state.input.charCodeAt(state.position - 1))) break;
			} else if (state.position === state.lineStart && testDocumentSeparator(state) || withinFlowCollection && isFlowIndicator(ch)) break;
			else if (isEol(ch)) {
				_line = state.line;
				_lineStart = state.lineStart;
				_lineIndent = state.lineIndent;
				skipSeparationSpace(state, false, -1);
				if (state.lineIndent >= nodeIndent) {
					hasPendingContent = true;
					ch = state.input.charCodeAt(state.position);
					continue;
				} else {
					state.position = captureEnd;
					state.line = _line;
					state.lineStart = _lineStart;
					state.lineIndent = _lineIndent;
					break;
				}
			}
			if (hasPendingContent) {
				captureSegment(state, captureStart, captureEnd, false);
				writeFoldedLines(state, state.line - _line);
				captureStart = captureEnd = state.position;
				hasPendingContent = false;
			}
			if (!isWhiteSpace(ch)) captureEnd = state.position + 1;
			ch = state.input.charCodeAt(++state.position);
		}
		captureSegment(state, captureStart, captureEnd, false);
		if (state.result) return true;
		state.kind = _kind;
		state.result = _result;
		return false;
	}
	function readSingleQuotedScalar(state, nodeIndent) {
		let captureStart;
		let captureEnd;
		let ch = state.input.charCodeAt(state.position);
		if (ch !== 39) return false;
		state.kind = "scalar";
		state.result = "";
		state.position++;
		captureStart = captureEnd = state.position;
		while ((ch = state.input.charCodeAt(state.position)) !== 0) if (ch === 39) {
			captureSegment(state, captureStart, state.position, true);
			ch = state.input.charCodeAt(++state.position);
			if (ch === 39) {
				captureStart = state.position;
				state.position++;
				captureEnd = state.position;
			} else return true;
		} else if (isEol(ch)) {
			captureSegment(state, captureStart, captureEnd, true);
			writeFoldedLines(state, skipSeparationSpace(state, false, nodeIndent));
			captureStart = captureEnd = state.position;
		} else if (state.position === state.lineStart && testDocumentSeparator(state)) throwError(state, "unexpected end of the document within a single quoted scalar");
		else {
			state.position++;
			if (!isWhiteSpace(ch)) captureEnd = state.position;
		}
		throwError(state, "unexpected end of the stream within a single quoted scalar");
	}
	function readDoubleQuotedScalar(state, nodeIndent) {
		let captureStart;
		let captureEnd;
		let tmp;
		let ch = state.input.charCodeAt(state.position);
		if (ch !== 34) return false;
		state.kind = "scalar";
		state.result = "";
		state.position++;
		captureStart = captureEnd = state.position;
		while ((ch = state.input.charCodeAt(state.position)) !== 0) if (ch === 34) {
			captureSegment(state, captureStart, state.position, true);
			state.position++;
			return true;
		} else if (ch === 92) {
			captureSegment(state, captureStart, state.position, true);
			ch = state.input.charCodeAt(++state.position);
			if (isEol(ch)) skipSeparationSpace(state, false, nodeIndent);
			else if (ch < 256 && simpleEscapeCheck[ch]) {
				state.result += simpleEscapeMap[ch];
				state.position++;
			} else if ((tmp = escapedHexLen(ch)) > 0) {
				let hexLength = tmp;
				let hexResult = 0;
				for (; hexLength > 0; hexLength--) {
					ch = state.input.charCodeAt(++state.position);
					if ((tmp = fromHexCode(ch)) >= 0) hexResult = (hexResult << 4) + tmp;
					else throwError(state, "expected hexadecimal character");
				}
				state.result += charFromCodepoint(hexResult);
				state.position++;
			} else throwError(state, "unknown escape sequence");
			captureStart = captureEnd = state.position;
		} else if (isEol(ch)) {
			captureSegment(state, captureStart, captureEnd, true);
			writeFoldedLines(state, skipSeparationSpace(state, false, nodeIndent));
			captureStart = captureEnd = state.position;
		} else if (state.position === state.lineStart && testDocumentSeparator(state)) throwError(state, "unexpected end of the document within a double quoted scalar");
		else {
			state.position++;
			if (!isWhiteSpace(ch)) captureEnd = state.position;
		}
		throwError(state, "unexpected end of the stream within a double quoted scalar");
	}
	function readFlowCollection(state, nodeIndent) {
		let readNext = true;
		let _line;
		let _lineStart;
		let _pos;
		const _tag = state.tag;
		let _result;
		const _anchor = state.anchor;
		let terminator;
		let isPair;
		let isExplicitPair;
		let isMapping;
		const overridableKeys = /* @__PURE__ */ Object.create(null);
		let keyNode;
		let keyTag;
		let valueNode;
		let ch = state.input.charCodeAt(state.position);
		if (ch === 91) {
			terminator = 93;
			isMapping = false;
			_result = [];
		} else if (ch === 123) {
			terminator = 125;
			isMapping = true;
			_result = {};
		} else return false;
		if (state.anchor !== null) storeAnchor(state, state.anchor, _result);
		ch = state.input.charCodeAt(++state.position);
		while (ch !== 0) {
			skipSeparationSpace(state, true, nodeIndent);
			ch = state.input.charCodeAt(state.position);
			if (ch === terminator) {
				state.position++;
				state.tag = _tag;
				state.anchor = _anchor;
				state.kind = isMapping ? "mapping" : "sequence";
				state.result = _result;
				return true;
			} else if (!readNext) throwError(state, "missed comma between flow collection entries");
			else if (ch === 44) throwError(state, "expected the node content, but found ','");
			keyTag = keyNode = valueNode = null;
			isPair = isExplicitPair = false;
			if (ch === 63) {
				if (isWsOrEol(state.input.charCodeAt(state.position + 1))) {
					isPair = isExplicitPair = true;
					state.position++;
					skipSeparationSpace(state, true, nodeIndent);
				}
			}
			_line = state.line;
			_lineStart = state.lineStart;
			_pos = state.position;
			composeNode(state, nodeIndent, CONTEXT_FLOW_IN, false, true);
			keyTag = state.tag;
			keyNode = state.result;
			skipSeparationSpace(state, true, nodeIndent);
			ch = state.input.charCodeAt(state.position);
			if ((isExplicitPair || state.line === _line) && ch === 58) {
				isPair = true;
				ch = state.input.charCodeAt(++state.position);
				skipSeparationSpace(state, true, nodeIndent);
				composeNode(state, nodeIndent, CONTEXT_FLOW_IN, false, true);
				valueNode = state.result;
			}
			if (isMapping) storeMappingPair(state, _result, overridableKeys, keyTag, keyNode, valueNode, _line, _lineStart, _pos);
			else if (isPair) _result.push(storeMappingPair(state, null, overridableKeys, keyTag, keyNode, valueNode, _line, _lineStart, _pos));
			else _result.push(keyNode);
			skipSeparationSpace(state, true, nodeIndent);
			ch = state.input.charCodeAt(state.position);
			if (ch === 44) {
				readNext = true;
				ch = state.input.charCodeAt(++state.position);
			} else readNext = false;
		}
		throwError(state, "unexpected end of the stream within a flow collection");
	}
	function readBlockScalar(state, nodeIndent) {
		let folding;
		let chomping = CHOMPING_CLIP;
		let didReadContent = false;
		let detectedIndent = false;
		let textIndent = nodeIndent;
		let emptyLines = 0;
		let atMoreIndented = false;
		let tmp;
		let ch = state.input.charCodeAt(state.position);
		if (ch === 124) folding = false;
		else if (ch === 62) folding = true;
		else return false;
		state.kind = "scalar";
		state.result = "";
		while (ch !== 0) {
			ch = state.input.charCodeAt(++state.position);
			if (ch === 43 || ch === 45) {
				if (CHOMPING_CLIP === chomping) chomping = ch === 43 ? CHOMPING_KEEP : CHOMPING_STRIP;
				else throwError(state, "repeat of a chomping mode identifier");
			} else if ((tmp = fromDecimalCode(ch)) >= 0) {
				if (tmp === 0) throwError(state, "bad explicit indentation width of a block scalar; it cannot be less than one");
				else if (!detectedIndent) {
					textIndent = nodeIndent + tmp - 1;
					detectedIndent = true;
				} else throwError(state, "repeat of an indentation width identifier");
			} else break;
		}
		if (isWhiteSpace(ch)) {
			do
				ch = state.input.charCodeAt(++state.position);
			while (isWhiteSpace(ch));
			if (ch === 35) do
				ch = state.input.charCodeAt(++state.position);
			while (!isEol(ch) && ch !== 0);
		}
		while (ch !== 0) {
			readLineBreak(state);
			state.lineIndent = 0;
			ch = state.input.charCodeAt(state.position);
			while ((!detectedIndent || state.lineIndent < textIndent) && ch === 32) {
				state.lineIndent++;
				ch = state.input.charCodeAt(++state.position);
			}
			if (!detectedIndent && state.lineIndent > textIndent) textIndent = state.lineIndent;
			if (isEol(ch)) {
				emptyLines++;
				continue;
			}
			if (!detectedIndent && textIndent === 0) throwError(state, "missing indentation for block scalar");
			if (state.lineIndent < textIndent) {
				if (chomping === CHOMPING_KEEP) state.result += common2.repeat("\n", didReadContent ? 1 + emptyLines : emptyLines);
				else if (chomping === CHOMPING_CLIP) {
					if (didReadContent) state.result += "\n";
				}
				break;
			}
			if (folding) {
				if (isWhiteSpace(ch)) {
					atMoreIndented = true;
					state.result += common2.repeat("\n", didReadContent ? 1 + emptyLines : emptyLines);
				} else if (atMoreIndented) {
					atMoreIndented = false;
					state.result += common2.repeat("\n", emptyLines + 1);
				} else if (emptyLines === 0) {
					if (didReadContent) state.result += " ";
				} else state.result += common2.repeat("\n", emptyLines);
			} else state.result += common2.repeat("\n", didReadContent ? 1 + emptyLines : emptyLines);
			didReadContent = true;
			detectedIndent = true;
			emptyLines = 0;
			const captureStart = state.position;
			while (!isEol(ch) && ch !== 0) ch = state.input.charCodeAt(++state.position);
			captureSegment(state, captureStart, state.position, false);
		}
		return true;
	}
	function readBlockSequence(state, nodeIndent) {
		const _tag = state.tag;
		const _anchor = state.anchor;
		const _result = [];
		let detected = false;
		if (state.firstTabInLine !== -1) return false;
		if (state.anchor !== null) storeAnchor(state, state.anchor, _result);
		let ch = state.input.charCodeAt(state.position);
		while (ch !== 0) {
			if (state.firstTabInLine !== -1) {
				state.position = state.firstTabInLine;
				throwError(state, "tab characters must not be used in indentation");
			}
			if (ch !== 45) break;
			if (!isWsOrEol(state.input.charCodeAt(state.position + 1))) break;
			detected = true;
			state.position++;
			if (skipSeparationSpace(state, true, -1)) {
				if (state.lineIndent <= nodeIndent) {
					_result.push(null);
					ch = state.input.charCodeAt(state.position);
					continue;
				}
			}
			const _line = state.line;
			composeNode(state, nodeIndent, CONTEXT_BLOCK_IN, false, true);
			_result.push(state.result);
			skipSeparationSpace(state, true, -1);
			ch = state.input.charCodeAt(state.position);
			if ((state.line === _line || state.lineIndent > nodeIndent) && ch !== 0) throwError(state, "bad indentation of a sequence entry");
			else if (state.lineIndent < nodeIndent) break;
		}
		if (detected) {
			state.tag = _tag;
			state.anchor = _anchor;
			state.kind = "sequence";
			state.result = _result;
			return true;
		}
		return false;
	}
	function readBlockMapping(state, nodeIndent, flowIndent) {
		let allowCompact;
		let _keyLine;
		let _keyLineStart;
		let _keyPos;
		const _tag = state.tag;
		const _anchor = state.anchor;
		const _result = {};
		const overridableKeys = /* @__PURE__ */ Object.create(null);
		let keyTag = null;
		let keyNode = null;
		let valueNode = null;
		let atExplicitKey = false;
		let detected = false;
		if (state.firstTabInLine !== -1) return false;
		if (state.anchor !== null) storeAnchor(state, state.anchor, _result);
		let ch = state.input.charCodeAt(state.position);
		while (ch !== 0) {
			if (!atExplicitKey && state.firstTabInLine !== -1) {
				state.position = state.firstTabInLine;
				throwError(state, "tab characters must not be used in indentation");
			}
			const following = state.input.charCodeAt(state.position + 1);
			const _line = state.line;
			if ((ch === 63 || ch === 58) && isWsOrEol(following)) {
				if (ch === 63) {
					if (atExplicitKey) {
						storeMappingPair(state, _result, overridableKeys, keyTag, keyNode, null, _keyLine, _keyLineStart, _keyPos);
						keyTag = keyNode = valueNode = null;
					}
					detected = true;
					atExplicitKey = true;
					allowCompact = true;
				} else if (atExplicitKey) {
					atExplicitKey = false;
					allowCompact = true;
				} else throwError(state, "incomplete explicit mapping pair; a key node is missed; or followed by a non-tabulated empty line");
				state.position += 1;
				ch = following;
			} else {
				_keyLine = state.line;
				_keyLineStart = state.lineStart;
				_keyPos = state.position;
				if (!composeNode(state, flowIndent, CONTEXT_FLOW_OUT, false, true)) break;
				if (state.line === _line) {
					ch = state.input.charCodeAt(state.position);
					while (isWhiteSpace(ch)) ch = state.input.charCodeAt(++state.position);
					if (ch === 58) {
						ch = state.input.charCodeAt(++state.position);
						if (!isWsOrEol(ch)) throwError(state, "a whitespace character is expected after the key-value separator within a block mapping");
						if (atExplicitKey) {
							storeMappingPair(state, _result, overridableKeys, keyTag, keyNode, null, _keyLine, _keyLineStart, _keyPos);
							keyTag = keyNode = valueNode = null;
						}
						detected = true;
						atExplicitKey = false;
						allowCompact = false;
						keyTag = state.tag;
						keyNode = state.result;
					} else if (detected) throwError(state, "can not read an implicit mapping pair; a colon is missed");
					else {
						state.tag = _tag;
						state.anchor = _anchor;
						return true;
					}
				} else if (detected) throwError(state, "can not read a block mapping entry; a multiline key may not be an implicit key");
				else {
					state.tag = _tag;
					state.anchor = _anchor;
					return true;
				}
			}
			if (state.line === _line || state.lineIndent > nodeIndent) {
				if (atExplicitKey) {
					_keyLine = state.line;
					_keyLineStart = state.lineStart;
					_keyPos = state.position;
				}
				if (composeNode(state, nodeIndent, CONTEXT_BLOCK_OUT, true, allowCompact)) {
					if (atExplicitKey) keyNode = state.result;
					else valueNode = state.result;
				}
				if (!atExplicitKey) {
					storeMappingPair(state, _result, overridableKeys, keyTag, keyNode, valueNode, _keyLine, _keyLineStart, _keyPos);
					keyTag = keyNode = valueNode = null;
				}
				skipSeparationSpace(state, true, -1);
				ch = state.input.charCodeAt(state.position);
			}
			if ((state.line === _line || state.lineIndent > nodeIndent) && ch !== 0) throwError(state, "bad indentation of a mapping entry");
			else if (state.lineIndent < nodeIndent) break;
		}
		if (atExplicitKey) storeMappingPair(state, _result, overridableKeys, keyTag, keyNode, null, _keyLine, _keyLineStart, _keyPos);
		if (detected) {
			state.tag = _tag;
			state.anchor = _anchor;
			state.kind = "mapping";
			state.result = _result;
		}
		return detected;
	}
	function readTagProperty(state) {
		let isVerbatim = false;
		let isNamed = false;
		let tagHandle;
		let tagName;
		let ch = state.input.charCodeAt(state.position);
		if (ch !== 33) return false;
		if (state.tag !== null) throwError(state, "duplication of a tag property");
		ch = state.input.charCodeAt(++state.position);
		if (ch === 60) {
			isVerbatim = true;
			ch = state.input.charCodeAt(++state.position);
		} else if (ch === 33) {
			isNamed = true;
			tagHandle = "!!";
			ch = state.input.charCodeAt(++state.position);
		} else tagHandle = "!";
		let _position = state.position;
		if (isVerbatim) {
			do
				ch = state.input.charCodeAt(++state.position);
			while (ch !== 0 && ch !== 62);
			if (state.position < state.length) {
				tagName = state.input.slice(_position, state.position);
				ch = state.input.charCodeAt(++state.position);
			} else throwError(state, "unexpected end of the stream within a verbatim tag");
		} else {
			while (ch !== 0 && !isWsOrEol(ch)) {
				if (ch === 33) {
					if (!isNamed) {
						tagHandle = state.input.slice(_position - 1, state.position + 1);
						if (!PATTERN_TAG_HANDLE.test(tagHandle)) throwError(state, "named tag handle cannot contain such characters");
						isNamed = true;
						_position = state.position + 1;
					} else throwError(state, "tag suffix cannot contain exclamation marks");
				}
				ch = state.input.charCodeAt(++state.position);
			}
			tagName = state.input.slice(_position, state.position);
			if (PATTERN_FLOW_INDICATORS.test(tagName)) throwError(state, "tag suffix cannot contain flow indicator characters");
		}
		if (tagName && !PATTERN_TAG_URI.test(tagName)) throwError(state, "tag name cannot contain such characters: " + tagName);
		try {
			tagName = decodeURIComponent(tagName);
		} catch (err) {
			throwError(state, "tag name is malformed: " + tagName);
		}
		if (isVerbatim) state.tag = tagName;
		else if (_hasOwnProperty.call(state.tagMap, tagHandle)) state.tag = state.tagMap[tagHandle] + tagName;
		else if (tagHandle === "!") state.tag = "!" + tagName;
		else if (tagHandle === "!!") state.tag = "tag:yaml.org,2002:" + tagName;
		else throwError(state, "undeclared tag handle \"" + tagHandle + "\"");
		return true;
	}
	function readAnchorProperty(state) {
		let ch = state.input.charCodeAt(state.position);
		if (ch !== 38) return false;
		if (state.anchor !== null) throwError(state, "duplication of an anchor property");
		ch = state.input.charCodeAt(++state.position);
		const _position = state.position;
		while (ch !== 0 && !isWsOrEol(ch) && !isFlowIndicator(ch)) ch = state.input.charCodeAt(++state.position);
		if (state.position === _position) throwError(state, "name of an anchor node must contain at least one character");
		state.anchor = state.input.slice(_position, state.position);
		return true;
	}
	function readAlias(state) {
		let ch = state.input.charCodeAt(state.position);
		if (ch !== 42) return false;
		ch = state.input.charCodeAt(++state.position);
		const _position = state.position;
		while (ch !== 0 && !isWsOrEol(ch) && !isFlowIndicator(ch)) ch = state.input.charCodeAt(++state.position);
		if (state.position === _position) throwError(state, "name of an alias node must contain at least one character");
		const alias = state.input.slice(_position, state.position);
		if (!_hasOwnProperty.call(state.anchorMap, alias)) throwError(state, "unidentified alias \"" + alias + "\"");
		state.result = state.anchorMap[alias];
		skipSeparationSpace(state, true, -1);
		return true;
	}
	function tryReadBlockMappingFromProperty(state, propertyStart, nodeIndent, flowIndent) {
		const fallbackState = snapshotState(state);
		beginAnchorTransaction(state);
		restoreState(state, propertyStart);
		state.tag = null;
		state.anchor = null;
		state.kind = null;
		state.result = null;
		if (readBlockMapping(state, nodeIndent, flowIndent) && state.kind === "mapping") {
			commitAnchorTransaction(state);
			return true;
		}
		rollbackAnchorTransaction(state);
		restoreState(state, fallbackState);
		return false;
	}
	function composeNode(state, parentIndent, nodeContext, allowToSeek, allowCompact) {
		let allowBlockScalars;
		let allowBlockCollections;
		let indentStatus = 1;
		let atNewLine = false;
		let hasContent = false;
		let propertyStart = null;
		let type2;
		let flowIndent;
		let blockIndent;
		if (state.depth >= state.maxDepth) throwError(state, "nesting exceeded maxDepth (" + state.maxDepth + ")");
		state.depth += 1;
		if (state.listener !== null) state.listener("open", state);
		state.tag = null;
		state.anchor = null;
		state.kind = null;
		state.result = null;
		const allowBlockStyles = allowBlockScalars = allowBlockCollections = CONTEXT_BLOCK_OUT === nodeContext || CONTEXT_BLOCK_IN === nodeContext;
		if (allowToSeek) {
			if (skipSeparationSpace(state, true, -1)) {
				atNewLine = true;
				if (state.lineIndent > parentIndent) indentStatus = 1;
				else if (state.lineIndent === parentIndent) indentStatus = 0;
				else if (state.lineIndent < parentIndent) indentStatus = -1;
			}
		}
		if (indentStatus === 1) while (true) {
			const ch = state.input.charCodeAt(state.position);
			const propertyState = snapshotState(state);
			if (atNewLine && (ch === 33 && state.tag !== null || ch === 38 && state.anchor !== null)) break;
			if (!readTagProperty(state) && !readAnchorProperty(state)) break;
			if (propertyStart === null) propertyStart = propertyState;
			if (skipSeparationSpace(state, true, -1)) {
				atNewLine = true;
				allowBlockCollections = allowBlockStyles;
				if (state.lineIndent > parentIndent) indentStatus = 1;
				else if (state.lineIndent === parentIndent) indentStatus = 0;
				else if (state.lineIndent < parentIndent) indentStatus = -1;
			} else allowBlockCollections = false;
		}
		if (allowBlockCollections) allowBlockCollections = atNewLine || allowCompact;
		if (indentStatus === 1 || CONTEXT_BLOCK_OUT === nodeContext) {
			if (CONTEXT_FLOW_IN === nodeContext || CONTEXT_FLOW_OUT === nodeContext) flowIndent = parentIndent;
			else flowIndent = parentIndent + 1;
			blockIndent = state.position - state.lineStart;
			if (indentStatus === 1) {
				if (allowBlockCollections && (readBlockSequence(state, blockIndent) || readBlockMapping(state, blockIndent, flowIndent)) || readFlowCollection(state, flowIndent)) hasContent = true;
				else {
					const ch = state.input.charCodeAt(state.position);
					if (propertyStart !== null && allowBlockStyles && !allowBlockCollections && ch !== 124 && ch !== 62 && tryReadBlockMappingFromProperty(state, propertyStart, propertyStart.position - propertyStart.lineStart, flowIndent)) hasContent = true;
					else if (allowBlockScalars && readBlockScalar(state, flowIndent) || readSingleQuotedScalar(state, flowIndent) || readDoubleQuotedScalar(state, flowIndent)) hasContent = true;
					else if (readAlias(state)) {
						hasContent = true;
						if (state.tag !== null || state.anchor !== null) throwError(state, "alias node should not have any properties");
					} else if (readPlainScalar(state, flowIndent, CONTEXT_FLOW_IN === nodeContext)) {
						hasContent = true;
						if (state.tag === null) state.tag = "?";
					}
					if (state.anchor !== null) storeAnchor(state, state.anchor, state.result);
				}
			} else if (indentStatus === 0) hasContent = allowBlockCollections && readBlockSequence(state, blockIndent);
		}
		if (state.tag === null) {
			if (state.anchor !== null) storeAnchor(state, state.anchor, state.result);
		} else if (state.tag === "?") {
			if (state.result !== null && state.kind !== "scalar") throwError(state, "unacceptable node kind for !<?> tag; it should be \"scalar\", not \"" + state.kind + "\"");
			for (let typeIndex = 0, typeQuantity = state.implicitTypes.length; typeIndex < typeQuantity; typeIndex += 1) {
				type2 = state.implicitTypes[typeIndex];
				if (type2.resolve(state.result)) {
					state.result = type2.construct(state.result);
					state.tag = type2.tag;
					if (state.anchor !== null) storeAnchor(state, state.anchor, state.result);
					break;
				}
			}
		} else if (state.tag !== "!") {
			if (_hasOwnProperty.call(state.typeMap[state.kind || "fallback"], state.tag)) type2 = state.typeMap[state.kind || "fallback"][state.tag];
			else {
				type2 = null;
				const typeList = state.typeMap.multi[state.kind || "fallback"];
				for (let typeIndex = 0, typeQuantity = typeList.length; typeIndex < typeQuantity; typeIndex += 1) if (state.tag.slice(0, typeList[typeIndex].tag.length) === typeList[typeIndex].tag) {
					type2 = typeList[typeIndex];
					break;
				}
			}
			if (!type2) throwError(state, "unknown tag !<" + state.tag + ">");
			if (state.result !== null && type2.kind !== state.kind) throwError(state, "unacceptable node kind for !<" + state.tag + "> tag; it should be \"" + type2.kind + "\", not \"" + state.kind + "\"");
			if (!type2.resolve(state.result, state.tag)) throwError(state, "cannot resolve a node with !<" + state.tag + "> explicit tag");
			else {
				state.result = type2.construct(state.result, state.tag);
				if (state.anchor !== null) storeAnchor(state, state.anchor, state.result);
			}
		}
		if (state.listener !== null) state.listener("close", state);
		state.depth -= 1;
		return state.tag !== null || state.anchor !== null || hasContent;
	}
	function readDocument(state) {
		const documentStart = state.position;
		let hasDirectives = false;
		let ch;
		state.version = null;
		state.checkLineBreaks = state.legacy;
		state.tagMap = /* @__PURE__ */ Object.create(null);
		state.anchorMap = /* @__PURE__ */ Object.create(null);
		while ((ch = state.input.charCodeAt(state.position)) !== 0) {
			skipSeparationSpace(state, true, -1);
			ch = state.input.charCodeAt(state.position);
			if (state.lineIndent > 0 || ch !== 37) break;
			hasDirectives = true;
			ch = state.input.charCodeAt(++state.position);
			let _position = state.position;
			while (ch !== 0 && !isWsOrEol(ch)) ch = state.input.charCodeAt(++state.position);
			const directiveName = state.input.slice(_position, state.position);
			const directiveArgs = [];
			if (directiveName.length < 1) throwError(state, "directive name must not be less than one character in length");
			while (ch !== 0) {
				while (isWhiteSpace(ch)) ch = state.input.charCodeAt(++state.position);
				if (ch === 35) {
					do
						ch = state.input.charCodeAt(++state.position);
					while (ch !== 0 && !isEol(ch));
					break;
				}
				if (isEol(ch)) break;
				_position = state.position;
				while (ch !== 0 && !isWsOrEol(ch)) ch = state.input.charCodeAt(++state.position);
				directiveArgs.push(state.input.slice(_position, state.position));
			}
			if (ch !== 0) readLineBreak(state);
			if (_hasOwnProperty.call(directiveHandlers, directiveName)) directiveHandlers[directiveName](state, directiveName, directiveArgs);
			else throwWarning(state, "unknown document directive \"" + directiveName + "\"");
		}
		skipSeparationSpace(state, true, -1);
		if (state.lineIndent === 0 && state.input.charCodeAt(state.position) === 45 && state.input.charCodeAt(state.position + 1) === 45 && state.input.charCodeAt(state.position + 2) === 45) {
			state.position += 3;
			skipSeparationSpace(state, true, -1);
		} else if (hasDirectives) throwError(state, "directives end mark is expected");
		composeNode(state, state.lineIndent - 1, CONTEXT_BLOCK_OUT, false, true);
		skipSeparationSpace(state, true, -1);
		if (state.checkLineBreaks && PATTERN_NON_ASCII_LINE_BREAKS.test(state.input.slice(documentStart, state.position))) throwWarning(state, "non-ASCII line breaks are interpreted as content");
		state.documents.push(state.result);
		if (state.position === state.lineStart && testDocumentSeparator(state)) {
			if (state.input.charCodeAt(state.position) === 46) {
				state.position += 3;
				skipSeparationSpace(state, true, -1);
			}
			return;
		}
		if (state.position < state.length - 1) throwError(state, "end of the stream or a document separator is expected");
	}
	function loadDocuments(input, options) {
		input = String(input);
		options = options || {};
		if (input.length !== 0) {
			if (input.charCodeAt(input.length - 1) !== 10 && input.charCodeAt(input.length - 1) !== 13) input += "\n";
			if (input.charCodeAt(0) === 65279) input = input.slice(1);
		}
		const state = new State(input, options);
		const nullpos = input.indexOf("\0");
		if (nullpos !== -1) {
			state.position = nullpos;
			throwError(state, "null byte is not allowed in input");
		}
		state.input += "\0";
		while (state.input.charCodeAt(state.position) === 32) {
			state.lineIndent += 1;
			state.position += 1;
		}
		while (state.position < state.length - 1) readDocument(state);
		return state.documents;
	}
	function loadAll2(input, iterator, options) {
		if (iterator !== null && typeof iterator === "object" && typeof options === "undefined") {
			options = iterator;
			iterator = null;
		}
		const documents = loadDocuments(input, options);
		if (typeof iterator !== "function") return documents;
		for (let index = 0, length = documents.length; index < length; index += 1) iterator(documents[index]);
	}
	function load2(input, options) {
		const documents = loadDocuments(input, options);
		if (documents.length === 0) return;
		else if (documents.length === 1) return documents[0];
		throw new YAMLException2("expected a single document in the stream, but found more");
	}
	loader.loadAll = loadAll2;
	loader.load = load2;
	return loader;
}
var dumper = {};
var hasRequiredDumper;
function requireDumper() {
	if (hasRequiredDumper) return dumper;
	hasRequiredDumper = 1;
	const common2 = requireCommon();
	const YAMLException2 = requireException();
	const DEFAULT_SCHEMA2 = require_default();
	const _toString = Object.prototype.toString;
	const _hasOwnProperty = Object.prototype.hasOwnProperty;
	const CHAR_BOM = 65279;
	const CHAR_TAB = 9;
	const CHAR_LINE_FEED = 10;
	const CHAR_CARRIAGE_RETURN = 13;
	const CHAR_SPACE = 32;
	const CHAR_EXCLAMATION = 33;
	const CHAR_DOUBLE_QUOTE = 34;
	const CHAR_SHARP = 35;
	const CHAR_PERCENT = 37;
	const CHAR_AMPERSAND = 38;
	const CHAR_SINGLE_QUOTE = 39;
	const CHAR_ASTERISK = 42;
	const CHAR_COMMA = 44;
	const CHAR_MINUS = 45;
	const CHAR_COLON = 58;
	const CHAR_EQUALS = 61;
	const CHAR_GREATER_THAN = 62;
	const CHAR_QUESTION = 63;
	const CHAR_COMMERCIAL_AT = 64;
	const CHAR_LEFT_SQUARE_BRACKET = 91;
	const CHAR_RIGHT_SQUARE_BRACKET = 93;
	const CHAR_GRAVE_ACCENT = 96;
	const CHAR_LEFT_CURLY_BRACKET = 123;
	const CHAR_VERTICAL_LINE = 124;
	const CHAR_RIGHT_CURLY_BRACKET = 125;
	const ESCAPE_SEQUENCES = {};
	ESCAPE_SEQUENCES[0] = "\\0";
	ESCAPE_SEQUENCES[7] = "\\a";
	ESCAPE_SEQUENCES[8] = "\\b";
	ESCAPE_SEQUENCES[9] = "\\t";
	ESCAPE_SEQUENCES[10] = "\\n";
	ESCAPE_SEQUENCES[11] = "\\v";
	ESCAPE_SEQUENCES[12] = "\\f";
	ESCAPE_SEQUENCES[13] = "\\r";
	ESCAPE_SEQUENCES[27] = "\\e";
	ESCAPE_SEQUENCES[34] = "\\\"";
	ESCAPE_SEQUENCES[92] = "\\\\";
	ESCAPE_SEQUENCES[133] = "\\N";
	ESCAPE_SEQUENCES[160] = "\\_";
	ESCAPE_SEQUENCES[8232] = "\\L";
	ESCAPE_SEQUENCES[8233] = "\\P";
	const DEPRECATED_BOOLEANS_SYNTAX = [
		"y",
		"Y",
		"yes",
		"Yes",
		"YES",
		"on",
		"On",
		"ON",
		"n",
		"N",
		"no",
		"No",
		"NO",
		"off",
		"Off",
		"OFF"
	];
	const DEPRECATED_BASE60_SYNTAX = /^[-+]?[0-9_]+(?::[0-9_]+)+(?:\.[0-9_]*)?$/;
	function compileStyleMap(schema2, map2) {
		if (map2 === null) return {};
		const result = {};
		const keys = Object.keys(map2);
		for (let index = 0, length = keys.length; index < length; index += 1) {
			let tag = keys[index];
			let style = String(map2[tag]);
			if (tag.slice(0, 2) === "!!") tag = "tag:yaml.org,2002:" + tag.slice(2);
			const type2 = schema2.compiledTypeMap["fallback"][tag];
			if (type2 && _hasOwnProperty.call(type2.styleAliases, style)) style = type2.styleAliases[style];
			result[tag] = style;
		}
		return result;
	}
	function encodeHex(character) {
		let handle;
		let length;
		const string = character.toString(16).toUpperCase();
		if (character <= 255) {
			handle = "x";
			length = 2;
		} else if (character <= 65535) {
			handle = "u";
			length = 4;
		} else if (character <= 4294967295) {
			handle = "U";
			length = 8;
		} else throw new YAMLException2("code point within a string may not be greater than 0xFFFFFFFF");
		return "\\" + handle + common2.repeat("0", length - string.length) + string;
	}
	const QUOTING_TYPE_SINGLE = 1;
	const QUOTING_TYPE_DOUBLE = 2;
	function State(options) {
		this.schema = options["schema"] || DEFAULT_SCHEMA2;
		this.indent = Math.max(1, options["indent"] || 2);
		this.noArrayIndent = options["noArrayIndent"] || false;
		this.skipInvalid = options["skipInvalid"] || false;
		this.flowLevel = common2.isNothing(options["flowLevel"]) ? -1 : options["flowLevel"];
		this.styleMap = compileStyleMap(this.schema, options["styles"] || null);
		this.sortKeys = options["sortKeys"] || false;
		this.lineWidth = options["lineWidth"] || 80;
		this.noRefs = options["noRefs"] || false;
		this.noCompatMode = options["noCompatMode"] || false;
		this.condenseFlow = options["condenseFlow"] || false;
		this.quotingType = options["quotingType"] === "\"" ? QUOTING_TYPE_DOUBLE : QUOTING_TYPE_SINGLE;
		this.forceQuotes = options["forceQuotes"] || false;
		this.replacer = typeof options["replacer"] === "function" ? options["replacer"] : null;
		this.implicitTypes = this.schema.compiledImplicit;
		this.explicitTypes = this.schema.compiledExplicit;
		this.tag = null;
		this.result = "";
		this.duplicates = [];
		this.usedDuplicates = null;
	}
	function indentString(string, spaces) {
		const ind = common2.repeat(" ", spaces);
		let position = 0;
		let result = "";
		const length = string.length;
		while (position < length) {
			let line;
			const next = string.indexOf("\n", position);
			if (next === -1) {
				line = string.slice(position);
				position = length;
			} else {
				line = string.slice(position, next + 1);
				position = next + 1;
			}
			if (line.length && line !== "\n") result += ind;
			result += line;
		}
		return result;
	}
	function generateNextLine(state, level) {
		return "\n" + common2.repeat(" ", state.indent * level);
	}
	function testImplicitResolving(state, str2) {
		for (let index = 0, length = state.implicitTypes.length; index < length; index += 1) if (state.implicitTypes[index].resolve(str2)) return true;
		return false;
	}
	function isWhitespace(c) {
		return c === CHAR_SPACE || c === CHAR_TAB;
	}
	function isPrintable(c) {
		return c >= 32 && c <= 126 || c >= 161 && c <= 55295 && c !== 8232 && c !== 8233 || c >= 57344 && c <= 65533 && c !== CHAR_BOM || c >= 65536 && c <= 1114111;
	}
	function isNsCharOrWhitespace(c) {
		return isPrintable(c) && c !== CHAR_BOM && c !== CHAR_CARRIAGE_RETURN && c !== CHAR_LINE_FEED;
	}
	function isPlainSafe(c, prev, inblock) {
		const cIsNsCharOrWhitespace = isNsCharOrWhitespace(c);
		const cIsNsChar = cIsNsCharOrWhitespace && !isWhitespace(c);
		return (inblock ? cIsNsCharOrWhitespace : cIsNsCharOrWhitespace && c !== CHAR_COMMA && c !== CHAR_LEFT_SQUARE_BRACKET && c !== CHAR_RIGHT_SQUARE_BRACKET && c !== CHAR_LEFT_CURLY_BRACKET && c !== CHAR_RIGHT_CURLY_BRACKET) && c !== CHAR_SHARP && !(prev === CHAR_COLON && !cIsNsChar) || isNsCharOrWhitespace(prev) && !isWhitespace(prev) && c === CHAR_SHARP || prev === CHAR_COLON && cIsNsChar;
	}
	function isPlainSafeFirst(c) {
		return isPrintable(c) && c !== CHAR_BOM && !isWhitespace(c) && c !== CHAR_MINUS && c !== CHAR_QUESTION && c !== CHAR_COLON && c !== CHAR_COMMA && c !== CHAR_LEFT_SQUARE_BRACKET && c !== CHAR_RIGHT_SQUARE_BRACKET && c !== CHAR_LEFT_CURLY_BRACKET && c !== CHAR_RIGHT_CURLY_BRACKET && c !== CHAR_SHARP && c !== CHAR_AMPERSAND && c !== CHAR_ASTERISK && c !== CHAR_EXCLAMATION && c !== CHAR_VERTICAL_LINE && c !== CHAR_EQUALS && c !== CHAR_GREATER_THAN && c !== CHAR_SINGLE_QUOTE && c !== CHAR_DOUBLE_QUOTE && c !== CHAR_PERCENT && c !== CHAR_COMMERCIAL_AT && c !== CHAR_GRAVE_ACCENT;
	}
	function isPlainSafeLast(c) {
		return !isWhitespace(c) && c !== CHAR_COLON;
	}
	function codePointAt(string, pos) {
		const first = string.charCodeAt(pos);
		let second;
		if (first >= 55296 && first <= 56319 && pos + 1 < string.length) {
			second = string.charCodeAt(pos + 1);
			if (second >= 56320 && second <= 57343) return (first - 55296) * 1024 + second - 56320 + 65536;
		}
		return first;
	}
	function needIndentIndicator(string) {
		return /^\n* /.test(string);
	}
	const STYLE_PLAIN = 1;
	const STYLE_SINGLE = 2;
	const STYLE_LITERAL = 3;
	const STYLE_FOLDED = 4;
	const STYLE_DOUBLE = 5;
	function chooseScalarStyle(string, singleLineOnly, indentPerLevel, lineWidth, testAmbiguousType, quotingType, forceQuotes, inblock) {
		let i;
		let char = 0;
		let prevChar = null;
		let hasLineBreak = false;
		let hasFoldableLine = false;
		const shouldTrackWidth = lineWidth !== -1;
		let previousLineBreak = -1;
		let plain = isPlainSafeFirst(codePointAt(string, 0)) && isPlainSafeLast(codePointAt(string, string.length - 1));
		if (singleLineOnly || forceQuotes) for (i = 0; i < string.length; char >= 65536 ? i += 2 : i++) {
			char = codePointAt(string, i);
			if (!isPrintable(char)) return STYLE_DOUBLE;
			plain = plain && isPlainSafe(char, prevChar, inblock);
			prevChar = char;
		}
		else {
			for (i = 0; i < string.length; char >= 65536 ? i += 2 : i++) {
				char = codePointAt(string, i);
				if (char === CHAR_LINE_FEED) {
					hasLineBreak = true;
					if (shouldTrackWidth) {
						hasFoldableLine = hasFoldableLine || i - previousLineBreak - 1 > lineWidth && string[previousLineBreak + 1] !== " ";
						previousLineBreak = i;
					}
				} else if (!isPrintable(char)) return STYLE_DOUBLE;
				plain = plain && isPlainSafe(char, prevChar, inblock);
				prevChar = char;
			}
			hasFoldableLine = hasFoldableLine || shouldTrackWidth && i - previousLineBreak - 1 > lineWidth && string[previousLineBreak + 1] !== " ";
		}
		if (!hasLineBreak && !hasFoldableLine) {
			if (plain && !forceQuotes && !testAmbiguousType(string)) return STYLE_PLAIN;
			return quotingType === QUOTING_TYPE_DOUBLE ? STYLE_DOUBLE : STYLE_SINGLE;
		}
		if (indentPerLevel > 9 && needIndentIndicator(string)) return STYLE_DOUBLE;
		if (!forceQuotes) return hasFoldableLine ? STYLE_FOLDED : STYLE_LITERAL;
		return quotingType === QUOTING_TYPE_DOUBLE ? STYLE_DOUBLE : STYLE_SINGLE;
	}
	function writeScalar(state, string, level, iskey, inblock) {
		state.dump = (function() {
			if (string.length === 0) return state.quotingType === QUOTING_TYPE_DOUBLE ? "\"\"" : "''";
			if (!state.noCompatMode) {
				if (DEPRECATED_BOOLEANS_SYNTAX.indexOf(string) !== -1 || DEPRECATED_BASE60_SYNTAX.test(string)) return state.quotingType === QUOTING_TYPE_DOUBLE ? "\"" + string + "\"" : "'" + string + "'";
			}
			const indent = state.indent * Math.max(1, level);
			const lineWidth = state.lineWidth === -1 ? -1 : Math.max(Math.min(state.lineWidth, 40), state.lineWidth - indent);
			const singleLineOnly = iskey || state.flowLevel > -1 && level >= state.flowLevel;
			function testAmbiguity(string2) {
				return testImplicitResolving(state, string2);
			}
			switch (chooseScalarStyle(string, singleLineOnly, state.indent, lineWidth, testAmbiguity, state.quotingType, state.forceQuotes && !iskey, inblock)) {
				case STYLE_PLAIN: return string;
				case STYLE_SINGLE: return "'" + string.replace(/'/g, "''") + "'";
				case STYLE_LITERAL: return "|" + blockHeader(string, state.indent) + dropEndingNewline(indentString(string, indent));
				case STYLE_FOLDED: return ">" + blockHeader(string, state.indent) + dropEndingNewline(indentString(foldString(string, lineWidth), indent));
				case STYLE_DOUBLE: return "\"" + escapeString(string) + "\"";
				default: throw new YAMLException2("impossible error: invalid scalar style");
			}
		})();
	}
	function blockHeader(string, indentPerLevel) {
		const indentIndicator = needIndentIndicator(string) ? String(indentPerLevel) : "";
		const clip = string[string.length - 1] === "\n";
		return indentIndicator + (clip && (string[string.length - 2] === "\n" || string === "\n") ? "+" : clip ? "" : "-") + "\n";
	}
	function dropEndingNewline(string) {
		return string[string.length - 1] === "\n" ? string.slice(0, -1) : string;
	}
	function foldString(string, width) {
		const lineRe = /(\n+)([^\n]*)/g;
		let result = (function() {
			let nextLF = string.indexOf("\n");
			nextLF = nextLF !== -1 ? nextLF : string.length;
			lineRe.lastIndex = nextLF;
			return foldLine(string.slice(0, nextLF), width);
		})();
		let prevMoreIndented = string[0] === "\n" || string[0] === " ";
		let moreIndented;
		let match;
		while (match = lineRe.exec(string)) {
			const prefix = match[1];
			const line = match[2];
			moreIndented = line[0] === " ";
			result += prefix + (!prevMoreIndented && !moreIndented && line !== "" ? "\n" : "") + foldLine(line, width);
			prevMoreIndented = moreIndented;
		}
		return result;
	}
	function foldLine(line, width) {
		if (line === "" || line[0] === " ") return line;
		const breakRe = / [^ ]/g;
		let match;
		let start = 0;
		let end;
		let curr = 0;
		let next = 0;
		let result = "";
		while (match = breakRe.exec(line)) {
			next = match.index;
			if (next - start > width) {
				end = curr > start ? curr : next;
				result += "\n" + line.slice(start, end);
				start = end + 1;
			}
			curr = next;
		}
		result += "\n";
		if (line.length - start > width && curr > start) result += line.slice(start, curr) + "\n" + line.slice(curr + 1);
		else result += line.slice(start);
		return result.slice(1);
	}
	function escapeString(string) {
		let result = "";
		let char = 0;
		for (let i = 0; i < string.length; char >= 65536 ? i += 2 : i++) {
			char = codePointAt(string, i);
			const escapeSeq = ESCAPE_SEQUENCES[char];
			if (!escapeSeq && isPrintable(char)) {
				result += string[i];
				if (char >= 65536) result += string[i + 1];
			} else result += escapeSeq || encodeHex(char);
		}
		return result;
	}
	function writeFlowSequence(state, level, object) {
		let _result = "";
		const _tag = state.tag;
		for (let index = 0, length = object.length; index < length; index += 1) {
			let value = object[index];
			if (state.replacer) value = state.replacer.call(object, String(index), value);
			if (writeNode(state, level, value, false, false) || typeof value === "undefined" && writeNode(state, level, null, false, false)) {
				if (_result !== "") _result += "," + (!state.condenseFlow ? " " : "");
				_result += state.dump;
			}
		}
		state.tag = _tag;
		state.dump = "[" + _result + "]";
	}
	function writeBlockSequence(state, level, object, compact) {
		let _result = "";
		const _tag = state.tag;
		for (let index = 0, length = object.length; index < length; index += 1) {
			let value = object[index];
			if (state.replacer) value = state.replacer.call(object, String(index), value);
			if (writeNode(state, level + 1, value, true, true, false, true) || typeof value === "undefined" && writeNode(state, level + 1, null, true, true, false, true)) {
				if (!compact || _result !== "") _result += generateNextLine(state, level);
				if (state.dump && CHAR_LINE_FEED === state.dump.charCodeAt(0)) _result += "-";
				else _result += "- ";
				_result += state.dump;
			}
		}
		state.tag = _tag;
		state.dump = _result || "[]";
	}
	function writeFlowMapping(state, level, object) {
		let _result = "";
		const _tag = state.tag;
		const objectKeyList = Object.keys(object);
		for (let index = 0, length = objectKeyList.length; index < length; index += 1) {
			let pairBuffer = "";
			if (_result !== "") pairBuffer += ", ";
			if (state.condenseFlow) pairBuffer += "\"";
			const objectKey = objectKeyList[index];
			let objectValue = object[objectKey];
			if (state.replacer) objectValue = state.replacer.call(object, objectKey, objectValue);
			if (!writeNode(state, level, objectKey, false, false)) continue;
			if (state.dump.length > 1024) pairBuffer += "? ";
			pairBuffer += state.dump + (state.condenseFlow ? "\"" : "") + ":" + (state.condenseFlow ? "" : " ");
			if (!writeNode(state, level, objectValue, false, false)) continue;
			pairBuffer += state.dump;
			_result += pairBuffer;
		}
		state.tag = _tag;
		state.dump = "{" + _result + "}";
	}
	function writeBlockMapping(state, level, object, compact) {
		let _result = "";
		const _tag = state.tag;
		const objectKeyList = Object.keys(object);
		if (state.sortKeys === true) objectKeyList.sort();
		else if (typeof state.sortKeys === "function") objectKeyList.sort(state.sortKeys);
		else if (state.sortKeys) throw new YAMLException2("sortKeys must be a boolean or a function");
		for (let index = 0, length = objectKeyList.length; index < length; index += 1) {
			let pairBuffer = "";
			if (!compact || _result !== "") pairBuffer += generateNextLine(state, level);
			const objectKey = objectKeyList[index];
			let objectValue = object[objectKey];
			if (state.replacer) objectValue = state.replacer.call(object, objectKey, objectValue);
			if (!writeNode(state, level + 1, objectKey, true, true, true)) continue;
			const explicitPair = state.tag !== null && state.tag !== "?" || state.dump && state.dump.length > 1024;
			if (explicitPair) {
				if (state.dump && CHAR_LINE_FEED === state.dump.charCodeAt(0)) pairBuffer += "?";
				else pairBuffer += "? ";
			}
			pairBuffer += state.dump;
			if (explicitPair) pairBuffer += generateNextLine(state, level);
			if (!writeNode(state, level + 1, objectValue, true, explicitPair)) continue;
			if (state.dump && CHAR_LINE_FEED === state.dump.charCodeAt(0)) pairBuffer += ":";
			else pairBuffer += ": ";
			pairBuffer += state.dump;
			_result += pairBuffer;
		}
		state.tag = _tag;
		state.dump = _result || "{}";
	}
	function detectType(state, object, explicit) {
		const typeList = explicit ? state.explicitTypes : state.implicitTypes;
		for (let index = 0, length = typeList.length; index < length; index += 1) {
			const type2 = typeList[index];
			if ((type2.instanceOf || type2.predicate) && (!type2.instanceOf || typeof object === "object" && object instanceof type2.instanceOf) && (!type2.predicate || type2.predicate(object))) {
				if (explicit) {
					if (type2.multi && type2.representName) state.tag = type2.representName(object);
					else state.tag = type2.tag;
				} else state.tag = "?";
				if (type2.represent) {
					const style = state.styleMap[type2.tag] || type2.defaultStyle;
					let _result;
					if (_toString.call(type2.represent) === "[object Function]") _result = type2.represent(object, style);
					else if (_hasOwnProperty.call(type2.represent, style)) _result = type2.represent[style](object, style);
					else throw new YAMLException2("!<" + type2.tag + "> tag resolver accepts not \"" + style + "\" style");
					state.dump = _result;
				}
				return true;
			}
		}
		return false;
	}
	function writeNode(state, level, object, block, compact, iskey, isblockseq) {
		state.tag = null;
		state.dump = object;
		if (!detectType(state, object, false)) detectType(state, object, true);
		const type2 = _toString.call(state.dump);
		const inblock = block;
		if (block) block = state.flowLevel < 0 || state.flowLevel > level;
		const objectOrArray = type2 === "[object Object]" || type2 === "[object Array]";
		let duplicateIndex;
		let duplicate;
		if (objectOrArray) {
			duplicateIndex = state.duplicates.indexOf(object);
			duplicate = duplicateIndex !== -1;
		}
		if (state.tag !== null && state.tag !== "?" || duplicate || state.indent !== 2 && level > 0) compact = false;
		if (duplicate && state.usedDuplicates[duplicateIndex]) state.dump = "*ref_" + duplicateIndex;
		else {
			if (objectOrArray && duplicate && !state.usedDuplicates[duplicateIndex]) state.usedDuplicates[duplicateIndex] = true;
			if (type2 === "[object Object]") {
				if (block && Object.keys(state.dump).length !== 0) {
					writeBlockMapping(state, level, state.dump, compact);
					if (duplicate) state.dump = "&ref_" + duplicateIndex + state.dump;
				} else {
					writeFlowMapping(state, level, state.dump);
					if (duplicate) state.dump = "&ref_" + duplicateIndex + " " + state.dump;
				}
			} else if (type2 === "[object Array]") {
				if (block && state.dump.length !== 0) {
					if (state.noArrayIndent && !isblockseq && level > 0) writeBlockSequence(state, level - 1, state.dump, compact);
					else writeBlockSequence(state, level, state.dump, compact);
					if (duplicate) state.dump = "&ref_" + duplicateIndex + state.dump;
				} else {
					writeFlowSequence(state, level, state.dump);
					if (duplicate) state.dump = "&ref_" + duplicateIndex + " " + state.dump;
				}
			} else if (type2 === "[object String]") {
				if (state.tag !== "?") writeScalar(state, state.dump, level, iskey, inblock);
			} else if (type2 === "[object Undefined]") return false;
			else {
				if (state.skipInvalid) return false;
				throw new YAMLException2("unacceptable kind of an object to dump " + type2);
			}
			if (state.tag !== null && state.tag !== "?") {
				let tagStr = encodeURI(state.tag[0] === "!" ? state.tag.slice(1) : state.tag).replace(/!/g, "%21");
				if (state.tag[0] === "!") tagStr = "!" + tagStr;
				else if (tagStr.slice(0, 18) === "tag:yaml.org,2002:") tagStr = "!!" + tagStr.slice(18);
				else tagStr = "!<" + tagStr + ">";
				state.dump = tagStr + " " + state.dump;
			}
		}
		return true;
	}
	function getDuplicateReferences(object, state) {
		const objects = [];
		const duplicatesIndexes = [];
		inspectNode(object, objects, duplicatesIndexes);
		const length = duplicatesIndexes.length;
		for (let index = 0; index < length; index += 1) state.duplicates.push(objects[duplicatesIndexes[index]]);
		state.usedDuplicates = new Array(length);
	}
	function inspectNode(object, objects, duplicatesIndexes) {
		if (object !== null && typeof object === "object") {
			const index = objects.indexOf(object);
			if (index !== -1) {
				if (duplicatesIndexes.indexOf(index) === -1) duplicatesIndexes.push(index);
			} else {
				objects.push(object);
				if (Array.isArray(object)) for (let i = 0, length = object.length; i < length; i += 1) inspectNode(object[i], objects, duplicatesIndexes);
				else {
					const objectKeyList = Object.keys(object);
					for (let i = 0, length = objectKeyList.length; i < length; i += 1) inspectNode(object[objectKeyList[i]], objects, duplicatesIndexes);
				}
			}
		}
	}
	function dump2(input, options) {
		options = options || {};
		const state = new State(options);
		if (!state.noRefs) getDuplicateReferences(input, state);
		let value = input;
		if (state.replacer) value = state.replacer.call({ "": value }, "", value);
		if (writeNode(state, 0, value, true, true)) return state.dump + "\n";
		return "";
	}
	dumper.dump = dump2;
	return dumper;
}
var hasRequiredJsYaml;
function requireJsYaml() {
	if (hasRequiredJsYaml) return jsYaml;
	hasRequiredJsYaml = 1;
	const loader2 = requireLoader();
	const dumper2 = requireDumper();
	function renamed(from, to) {
		return function() {
			throw new Error("Function yaml." + from + " is removed in js-yaml 4. Use yaml." + to + " instead, which is now safe by default.");
		};
	}
	jsYaml.Type = requireType();
	jsYaml.Schema = requireSchema();
	jsYaml.FAILSAFE_SCHEMA = requireFailsafe();
	jsYaml.JSON_SCHEMA = requireJson();
	jsYaml.CORE_SCHEMA = requireCore();
	jsYaml.DEFAULT_SCHEMA = require_default();
	jsYaml.load = loader2.load;
	jsYaml.loadAll = loader2.loadAll;
	jsYaml.dump = dumper2.dump;
	jsYaml.YAMLException = requireException();
	jsYaml.types = {
		binary: requireBinary(),
		float: requireFloat(),
		map: requireMap(),
		null: require_null(),
		pairs: requirePairs(),
		set: requireSet(),
		timestamp: requireTimestamp(),
		bool: requireBool(),
		int: requireInt(),
		merge: requireMerge(),
		omap: requireOmap(),
		seq: requireSeq(),
		str: requireStr()
	};
	jsYaml.safeLoad = renamed("safeLoad", "load");
	jsYaml.safeLoadAll = renamed("safeLoadAll", "loadAll");
	jsYaml.safeDump = renamed("safeDump", "dump");
	return jsYaml;
}
const { Type, Schema, FAILSAFE_SCHEMA, JSON_SCHEMA, CORE_SCHEMA, DEFAULT_SCHEMA, load, loadAll, dump, YAMLException, types, safeLoad, safeLoadAll, safeDump } = /* @__PURE__ */ getDefaultExportFromCjs(requireJsYaml());
// lib/types/kernel/schemas.js
function isRecord$1(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
/** Split a Markdown file into YAML frontmatter and body. */
function splitFrontmatter(text) {
	const normalized = text.replace(/^\uFEFF/, "");
	if (!normalized.startsWith("---\n") && !normalized.startsWith("---\r\n")) return {
		data: {},
		body: normalized,
		errors: [],
		present: false
	};
	const lines = normalized.split("\n");
	let end = -1;
	for (let index = 1; index < lines.length; index += 1) if ((lines[index] ?? "").trim() === "---") {
		end = index;
		break;
	}
	if (end < 0) return {
		data: {},
		body: normalized,
		errors: ["frontmatter 未闭合：缺少结尾 ---"],
		present: true
	};
	const yaml = lines.slice(1, end).join("\n");
	const body = lines.slice(end + 1).join("\n");
	let data;
	try {
		data = yaml.trim() === "" ? {} : load(yaml);
	} catch (error) {
		return {
			data: {},
			body,
			errors: [`frontmatter 不是合法 YAML：${error instanceof Error ? error.message : String(error)}`],
			present: true
		};
	}
	if (!isRecord$1(data)) return {
		data: {},
		body,
		errors: ["frontmatter 必须是映射"],
		present: true
	};
	return {
		data,
		body,
		errors: [],
		present: true
	};
}
// lib/types/kernel/cards.js
const HEADING_RE = /^##[ \t]+(.+?)[ \t]*$/gm;
/** A paper's sections are `\section{...}`; starred and short-title forms both occur. */
const TEX_HEADING_RE = /^[ \t]*\\section\*?(?:\[[^\]]*\])?\{([^}]*)\}(?:[ \t]*\\label\{[^}]*\})?[ \t]*$/gm;
const ITEM_RE = /^\s*(?:[-*+]|\d+[.)])\s+\S/;
const ITEM_MARK_RE = /^\s*(?:[-*+]|\d+[.)]|\\item\b)\s*/;
/**
* Split an artifact into its top-level sections.
*
* Markdown splits on `##` with the frontmatter excluded; LaTeX splits on
* `\section{...}`. Subsections stay inside their parent in both cases.
*/
function docSections(text, file = "") {
	const isTex = /\.tex$/i.test(file);
	const front = isTex ? {
		present: false,
		body: text
	} : splitFrontmatter(text);
	const body = front.present ? front.body : text;
	const matches = [...body.matchAll(isTex ? TEX_HEADING_RE : HEADING_RE)];
	return matches.map((match, index) => {
		const start = (match.index ?? 0) + match[0].length;
		const end = index + 1 < matches.length ? matches[index + 1]?.index ?? body.length : body.length;
		return {
			title: (match[1] ?? "").trim(),
			body: body.slice(start, end).trim()
		};
	});
}
/** List items in a section body: bullets, numbered lines, table rows. */
function sectionItems(body) {
	const lines = body.split("\n");
	const items = [];
	let current;
	for (const line of lines) {
		if (ITEM_RE.test(line)) {
			if (current !== void 0) items.push(current.trim());
			current = line.replace(ITEM_MARK_RE, "").trim();
			continue;
		}
		if (line.trim().startsWith("|") && !/^\s*\|[\s|:-]+\|\s*$/.test(line)) {
			const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
			if (cells.every((cell) => cell !== "")) {
				if (current !== void 0) items.push(current.trim());
				current = cells.join(" ");
			}
			continue;
		}
		if (current !== void 0 && line.trim() !== "") current = `${current} ${line.trim()}`;
	}
	if (current !== void 0) items.push(current.trim());
	return items.filter((item) => item !== "");
}
// lib/types/kernel/handoff.js
/**
* The session handoff: what the next session needs to know.
*
* A project outlives a conversation. The model that picks the project up
* tomorrow has the files and the ledger but not the reasoning it took to get
* here; the handoff is the one page that carries that over. It is a project
* file, not a chat summary and not a host-side memory: it travels with the
* repository, survives a model change, and can be read by the next session's
* first tool call without anyone restating anything.
*
* The document has three body sections (see `cards/handoff.yaml`) and a tiny
* frontmatter: when it was written, at which stage, at which plan version.
* Everything else is prose. `next` and `open` are read out of the body rather
* than duplicated into frontmatter — two copies of the same sentence drift, and
* a handoff that disagrees with itself is worse than none.
*/
const HANDOFF_PATH = "handoff.md";
const STAGE_RE = /^(frame|prove|present)$/;
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:\d{2})?$/;
/** Which body section carries what. Matched after heading normalization. */
const WHERE = "现在在哪";
const NEXT = "下一步";
const OPEN = "悬而未决与坑";
function normalizeHeading(raw) {
	return raw.replace(/^\s*[（(]?\d{1,3}[)）]?[.、)）:：]?\s*/, "").replace(/[\s:：、,，。]/g, "").trim();
}
/** Use the same heading rules for the human-readable progress and validation. */
function handoffProgress(text) {
	return docSections(text, HANDOFF_PATH).find((s) => normalizeHeading(s.title) === WHERE)?.body;
}
function firstSentence(section) {
	if (section === void 0) return "";
	for (const line of section.split("\n")) {
		const flat = line.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "").trim();
		if (flat !== "") return flat;
	}
	return "";
}
/** Read and parse `handoff.md`. Absent is not an error; malformed is. */
async function readHandoff(root) {
	let text;
	try {
		text = await readFile(resolve(root, HANDOFF_PATH), "utf8");
	} catch {
		return {
			handoff: null,
			errors: []
		};
	}
	return parseHandoff(text);
}
function parseHandoff(text) {
	const front = splitFrontmatter(text);
	if (!front.present) return {
		handoff: null,
		errors: ["缺少 frontmatter（at / stage / plan_version）"]
	};
	const errors = [];
	const rawAt = front.data.at;
	const at = rawAt instanceof Date && !Number.isNaN(rawAt.getTime()) ? rawAt.toISOString() : typeof rawAt === "string" && ISO_RE.test(rawAt.trim()) ? rawAt.trim() : null;
	if (at === null) errors.push("at 必须是 ISO-8601 时间，例如 \"2026-12-08T15:40:00+08:00\"（加引号写本地时间，否则 YAML 会当成 UTC）");
	const rawStage = front.data.stage;
	const stage = typeof rawStage === "string" && STAGE_RE.test(rawStage) ? rawStage : null;
	if (stage === null) errors.push("stage 必须是 frame / prove / present");
	const rawVersion = front.data.plan_version;
	const planVersion = typeof rawVersion === "number" && Number.isInteger(rawVersion) && rawVersion >= 0 ? rawVersion : null;
	if (rawVersion !== void 0 && planVersion === null) errors.push("plan_version 必须是非负整数");
	const sections = docSections(text, HANDOFF_PATH);
	if (sections.find((section) => normalizeHeading(section.title) === normalizeHeading(WHERE)) === void 0) errors.push(`正文缺少「${WHERE}」一节`);
	const nextSection = sections.find((section) => normalizeHeading(section.title) === normalizeHeading(NEXT));
	if (nextSection === void 0) errors.push(`正文缺少「${NEXT}」一节`);
	const openSection = sections.find((section) => normalizeHeading(section.title) === normalizeHeading(OPEN));
	const next = firstSentence(nextSection?.body);
	if (nextSection !== void 0 && next === "") errors.push(`「${NEXT}」一节是空的`);
	const open = openSection === void 0 ? [] : sectionItems(openSection.body).map((item) => item.replace(/\s+/g, " ").trim()).filter((item) => item !== "");
	if (errors.length > 0) return {
		handoff: null,
		errors
	};
	return {
		handoff: {
			at: at ?? "",
			stage,
			planVersion,
			next,
			open,
			text,
			bytes: Buffer.byteLength(text, "utf8")
		},
		errors: []
	};
}
/**
* How far the handoff has fallen behind the project.
*
* Two things make it stale. The ledger moved on without it (a write, a run, a
* stage action happened after `at`), or the two facts it pins down changed
* under it: the stage and the plan version. A handoff from three sessions ago
* that still says "下一步：跑 e1" is the most expensive kind of wrong, because
* the next session trusts it.
*/
function handoffAge(handoff, current) {
	const at = Date.parse(handoff.at);
	const after = at === NaN ? [] : current.events.filter((event) => Date.parse(event.ts) > at);
	const eventsSince = after.length === current.events.length && current.total > current.events.length ? current.total : after.length;
	const reasons = [];
	if (eventsSince > 20) reasons.push(`交接之后已有 ${String(eventsSince)} 条事件`);
	if (handoff.stage !== null && handoff.stage !== current.stage) reasons.push(`交接写的是 ${handoff.stage} 阶段，现在是 ${current.stage}`);
	if (handoff.planVersion !== null && handoff.planVersion !== (current.planVersion ?? 0)) reasons.push(`交接写的是方案 v${String(handoff.planVersion)}，现在是 ${current.planVersion === null ? "无版本" : `v${String(current.planVersion)}`}`);
	return {
		eventsSince,
		stale: reasons.length > 0,
		reasons,
		view: {
			...handoff,
			eventsSince,
			stale: reasons.length > 0,
			reasons
		}
	};
}
// lib/types/kernel/ledger.js
/**
* Append-only process ledger (`ledger/events.jsonl`).
*
* The ledger records *how* a project moved — skill runs, decision opens and
* resolutions, artifact writes, stage advances — never the scientific content
* itself. Files remain the content authority; this is the process trace.
*
* Fields are a subset of W3C PROV so a later export can map them:
* `agent` -> prov:Agent, `used`/`generated` -> prov:used / prov:wasGeneratedBy,
* `type` -> prov:Activity, `actor` records who was associated with it.
*/
const LEDGER_PATH = "ledger/events.jsonl";
const MAX_LEDGER_READ = 4e3;
function normalizeEvent(value) {
	if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
	const record = value;
	if (typeof record.type !== "string" || typeof record.ts !== "string") return null;
	const actor = record.actor === "human" || record.actor === "ai" || record.actor === "kernel" ? record.actor : "kernel";
	const agent = record.agent !== null && typeof record.agent === "object" && !Array.isArray(record.agent) && typeof record.agent.name === "string" ? record.agent : void 0;
	return {
		ts: record.ts,
		type: record.type,
		actor,
		...typeof record.project === "string" ? { project: record.project } : {},
		...typeof record.skill === "string" ? { skill: record.skill } : {},
		...agent === void 0 ? {} : { agent },
		...Array.isArray(record.used) ? { used: record.used.filter((item) => typeof item === "string") } : {},
		...Array.isArray(record.generated) ? { generated: record.generated.filter((item) => typeof item === "string") } : {},
		...record.data !== null && typeof record.data === "object" && !Array.isArray(record.data) ? { data: record.data } : {}
	};
}
/** Read the ledger tail, newest last. Malformed lines are counted, never thrown. */
async function readEvents(root, limit = 60) {
	let text;
	try {
		text = await readFile(resolve(root, LEDGER_PATH), "utf8");
	} catch {
		return {
			events: [],
			total: 0,
			malformed: 0,
			exists: false
		};
	}
	return parseEvents(text, limit);
}
function parseEvents(text, limit) {
	const lines = text.split("\n").filter((line) => line.trim() !== "");
	const events = [];
	let malformed = 0;
	for (const line of lines) {
		let parsed;
		try {
			parsed = JSON.parse(line);
		} catch {
			malformed += 1;
			continue;
		}
		const event = normalizeEvent(parsed);
		if (event === null) malformed += 1;
		else events.push(event);
	}
	const keep = Math.max(0, Math.min(limit, MAX_LEDGER_READ));
	return {
		events: events.slice(Math.max(0, events.length - keep)),
		total: events.length,
		malformed,
		exists: true
	};
}
// lib/types/kernel/records.js
/**
* The three ledgers that make up human authority in the three-stage model.
*
* A decision card asked the human to pick one of three futures, then recorded a
* click. That produced fourteen cards in eight days, six "no"s whose reasons
* lived in a YAML field nobody read, and one card so unreadable the human
* answered "我看不懂". The replacement splits the same information by lifetime:
*
* - `plan.md` — the one living plan, versioned, rewritten freely, and only
*   about the current plan.
* - `rulings/` — what the human said, kept forever, each with a check.
* - `lessons/` — what a route cost us, distilled to five fields, with the
*   debris deleted. A refusal is not archived: it is summarised, its reusable
*   parts are moved into an ordinary note, and its files are removed.
*
* None of the three is an approval. Approvals are `/ros-pass` and `/ros-back`.
*/
const PLAN_PATH = "plan.md";
const RULINGS_PATH = "rulings/rulings.yaml";
function isActiveRuling(ruling) {
	return ruling.dropped === void 0 && !ruling.supersededBy && ruling.source !== "back";
}
function isRecord(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
/**
* A scalar as text. YAML turns an unquoted `as_of: 2026-12-06` into a Date, and
* a Date silently became an empty string before: the plan then reported no date
* even though the file had one. Dates are rendered as their calendar day.
*/
function text(value) {
	if (typeof value === "string") return value.trim();
	if (value instanceof Date && Number.isFinite(value.getTime())) return value.toISOString().slice(0, 10);
	if (typeof value === "number" && Number.isFinite(value)) return String(value);
	return "";
}
async function readText(root, relative) {
	try {
		return await readFile(resolve(root, relative), "utf8");
	} catch {
		return null;
	}
}
function parseRulings(data) {
	if (!isRecord(data) || !Array.isArray(data.rulings)) return [];
	const out = [];
	for (const raw of data.rulings) {
		if (!isRecord(raw)) continue;
		const id = text(raw.id);
		if (id === "") continue;
		const check = isRecord(raw.check) ? raw.check : {};
		const kind = check.kind === "audit" || check.kind === "manual" ? check.kind : "missing";
		out.push({
			id,
			quote: text(raw.quote),
			...text(raw.source) ? { source: text(raw.source) } : {},
			rule: text(raw.rule),
			checkKind: kind,
			checkRef: text(check.ref),
			scope: text(raw.scope) === "" ? "global" : text(raw.scope),
			accident: text(raw.accident),
			revives: Array.isArray(raw.revives) ? raw.revives.filter((item) => typeof item === "string" && item.trim() !== "").map((item) => item.trim()) : [],
			clearsStall: raw.clears_stall === true,
			...isRecord(raw.dropped) ? { dropped: {
				at: text(raw.dropped.at),
				reason: text(raw.dropped.reason)
			} } : {},
			...text(raw.superseded_by) === "" ? {} : { supersededBy: text(raw.superseded_by) }
		});
	}
	return out;
}
/** Rulings are the human's words; a file that will not parse is loud, not silent. */
async function readRulings(root) {
	const raw = await readText(root, RULINGS_PATH);
	if (raw === null) return {
		rulings: [],
		parseErrors: 0,
		present: false
	};
	try {
		const parsed = load(raw);
		if (!isRecord(parsed)) return {
			rulings: [],
			parseErrors: 1,
			present: true
		};
		return {
			rulings: parseRulings(parsed),
			parseErrors: 0,
			present: true
		};
	} catch {
		return {
			rulings: [],
			parseErrors: 1,
			present: true
		};
	}
}
// lib/types/kernel/paper-id.js
function paperKey(ref) {
	const value = ref.trim();
	const id = /^(?:arxiv:\s*)?(\d{4}\.\d{4,5}(?:v\d+)?)(?=$|\s|§)/i.exec(value);
	if (id) return id[1];
	const doi = /^(?:doi:\s*|https?:\/\/doi\.org\/)(10\.\d{4,9}\/[^\s§]+)/i.exec(value)?.[1];
	if (doi && doi.isWellFormed()) return "doi-" + encodeURIComponent(doi.toLowerCase()).replaceAll("*", "%2A");
	const key = /^@([\w.:+-]+)(?=$|\s|§)/.exec(value)?.[1];
	return key ? "bib-" + encodeURIComponent(key) : null;
}
// lib/types/codex/pair.js
function object(v) {
	return !!v && typeof v === "object" && !Array.isArray(v);
}
function get(d, key) {
	return object(d) && Object.hasOwn(d, key) ? d[key] : void 0;
}
function total(v) {
	return typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
}
function rate(v) {
	return typeof v === "number" && v >= 0 && v <= 1;
}
const percent = (v) => (100 * v).toFixed(2) + "%";
function count(value, n) {
	return n > 0 && Math.abs(value * n - Math.round(value * n)) < 1e-8 ? Math.round(value * n) : null;
}
function breakdown(payload, names, a, b, positives, negatives) {
	const den = get(payload, "denominators");
	const per = get(get(payload, "metrics"), "pooled_per_condition");
	if (!object(den) || den.positives !== positives || den.negatives !== negatives || !object(per)) return;
	const groups = Object.keys(den).filter((k) => k.startsWith("actions_")).map((k) => k.slice(8));
	if (groups.length < 2 || groups.length > 50) return;
	const rows = [];
	let pos = 0, neg = 0;
	const sums = [
		0,
		0,
		0,
		0
	];
	for (const group of groups) {
		const n = get(den, "actions_" + group);
		const p = get(den, "positives_" + group);
		if (!total(n) || !total(p) || n < p || group.length > 100 || /[|\r\n]/.test(group)) return;
		const f = n - p;
		const values = names.flatMap((name) => ["recall", "fpr"].map((key, i) => {
			const d = i ? f : p;
			const r = get(get(get(per, name), key), group);
			return !d ? 0 : rate(r) ? count(r, d) : null;
		}));
		if (values.some((v) => v === null)) return;
		const [hitA, fpA, hitB, fpB] = values;
		values.forEach((v, i) => {
			sums[i] += v;
		});
		pos += p;
		neg += f;
		rows.push({
			group,
			hitDifference: hitA - hitB,
			falseAlarmDifference: fpA - fpB,
			hits: p ? [
				hitA,
				hitB,
				p
			] : null,
			alarms: f ? [
				fpA,
				fpB,
				f
			] : null
		});
	}
	const expected = [a, b].flatMap((row) => {
		const hit = row.tpr_at_1fpr, fp = row.fpr_at_1fpr;
		return [rate(hit) ? count(hit, positives) : null, rate(fp) ? count(fp, negatives) : null];
	});
	if (pos !== positives || neg !== negatives || expected.some((v, i) => v !== sums[i])) return;
	rows.sort((x, y) => Math.abs(y.hitDifference) - Math.abs(x.hitDifference) || Math.abs(y.falseAlarmDifference) - Math.abs(x.falseAlarmDifference));
	const fmt = (v, i) => v ? v[i] + "/" + v[2] : "—";
	return {
		order: names,
		groups: groups.length,
		shown: Math.min(rows.length, 12),
		table: [
			"| 条件 | 甲检出 | 乙检出 | 甲误报 | 乙误报 |",
			"|---|---:|---:|---:|---:|",
			...rows.slice(0, 12).map((r) => "| " + [
				r.group,
				fmt(r.hits, 0),
				fmt(r.hits, 1),
				fmt(r.alarms, 0),
				fmt(r.alarms, 1)
			].join(" | ") + " |")
		],
		note: "分组个数与总数已核对，按检出数差距排序。差额只表示数量之差，不能据此认定漏掉了哪些相同的样本。"
	};
}
function pair(payload, group, pointer, args) {
	const [left, right, condition] = args;
	const a = get(group, left);
	const b = get(group, right);
	if (!object(a) || !object(b) || left === right || !left || !right || !/^\/metrics(?:\/|$)/.test(pointer)) throw Error("请在同一指标组里选择两种不同的方法");
	if (args.some((s) => /[\r\n|]/.test(s) || s.length > 160)) throw Error("方法或条件名称有误");
	const table = ["| 指标 | " + left + " | " + right + " | 前者减后者 |", "|---|---:|---:|---:|"];
	const warnings = [];
	const limits = [];
	if (!total(a.positives) || !total(a.negatives) || a.positives !== b.positives || a.negatives !== b.negatives || a.n != null && a.n !== a.positives + a.negatives || b.n != null && b.n !== a.positives + a.negatives) throw Error("分母缺失或不一致。请分别检查各组样本。");
	let positives = a.positives;
	let negatives = a.negatives;
	function add(label, x, y, n, higher) {
		if (!rate(x) || !rate(y) || !n) return;
		const l = count(x, n);
		const r = count(y, n);
		const counts = l !== null && r !== null;
		const first = (counts ? l + "/" + n + " " : "") + percent(x);
		const second = (counts ? r + "/" + n + " " : "") + percent(y);
		const delta = (counts ? l - r + " 个，" : "") + ((x - y) * 100).toFixed(2) + " 个百分点";
		table.push("| " + [
			label,
			first,
			second,
			delta
		].join(" | ") + " |");
		const distance = higher ? 1 - y : y;
		limits.push(label + "相对 " + right + (higher ? " 最多提高 " : " 最多降低 ") + (distance * 100).toFixed(2) + " 个百分点");
	}
	if (condition !== void 0) {
		if (pointer !== "/metrics/pooled_action_level" || !condition) throw Error("条件统计需要动作级汇总和条件名称");
		const den = get(payload, "denominators");
		const p = get(den, "positives_" + condition);
		const n = get(den, "actions_" + condition);
		if (!total(p) || !total(n) || !n || p > positives || n < p || n - p > negatives || get(den, "positives") !== positives || get(den, "negatives") !== negatives) throw Error("无法确认这个条件的分母，不能用整体样本数代替");
		const per = get(get(payload, "metrics"), "pooled_per_condition");
		const at = (method, metric) => get(get(get(per, method), metric), condition);
		add("检出率", at(left, "recall"), at(right, "recall"), p, true);
		add("误报率", at(left, "fpr"), at(right, "fpr"), n - p, false);
		positives = p;
		negatives = n - p;
	} else {
		const key = [
			"tpr_at_1fpr",
			"tpr",
			"recall"
		].find((k) => rate(a[k]) && rate(b[k]));
		const fp = key === "tpr_at_1fpr" ? "fpr_at_1fpr" : "fpr";
		if (key) add("检出率", a[key], b[key], positives, true);
		add("实际误报率", a[fp], b[fp], negatives, false);
		if (key === "tpr_at_1fpr" && (!rate(a[fp]) || !rate(b[fp]) || a[fp] !== b[fp])) warnings.push("检出率的比较受实际误报率影响。指标名里的目标值不能代替实测。");
		for (const k of ["auroc", "ap"]) {
			const x = a[k], y = b[k];
			if (rate(x) && rate(y)) table.push("| " + [
				k.toUpperCase(),
				x.toFixed(4),
				y.toFixed(4),
				(x - y).toFixed(4)
			].join(" | ") + " |");
		}
	}
	if (table.length === 2) throw Error("未找到共同的可比指标，请查看原始结果");
	const byCondition = !condition && pointer === "/metrics/pooled_action_level" ? breakdown(payload, [left, right], a, b, positives, negatives) : void 0;
	return {
		pointer,
		condition: condition ?? null,
		positives,
		negatives,
		table,
		limits,
		warnings,
		byCondition,
		note: "个数按汇总比例与分母换算。相同分母不能证明样本逐条相同。差值按原精度计算。"
	};
}
function recordedPairs(payload) {
	const metrics = payload.metrics;
	const rows = get(metrics, "pooled_action_level");
	const matches = get(metrics, "matched_comparisons");
	if (!object(rows) || !object(matches)) return;
	const table = [];
	for (const [key, declared] of Object.entries(matches).slice(0, 8)) {
		const names = key.split("_vs_");
		if (names.length !== 2 || key.length > 150 || /[|\r\n]/.test(key)) continue;
		const [x, y] = names.map((name) => get(rows, name));
		if (!object(x) || !object(y) || !total(x.positives) || !total(x.negatives) || !x.positives || !x.negatives || x.positives !== y.positives || x.negatives !== y.negatives || x.n !== x.positives + x.negatives || y.n !== x.n || !rate(x.tpr_at_1fpr) || !rate(y.tpr_at_1fpr) || !rate(x.fpr_at_1fpr) || !rate(y.fpr_at_1fpr)) continue;
		const n = x.positives, m = x.negatives;
		const h1 = count(x.tpr_at_1fpr, n), h2 = count(y.tpr_at_1fpr, n);
		const f1 = count(x.fpr_at_1fpr, m), f2 = count(y.fpr_at_1fpr, m);
		if (h1 === null || h2 === null || f1 === null || f2 === null) continue;
		const delta = get(declared, "delta_tpr_at_1fpr_pp");
		if (typeof delta === "number" && Math.abs((h1 - h2) * 100 / n - delta) > .005) {
			table.push({
				methods: names,
				warning: "记录的差值与原始结果不符，请回查。"
			});
			continue;
		}
		table.push({
			methods: names,
			检出: [h1 + "/" + n, h2 + "/" + n],
			误报: [f1 + "/" + m, f2 + "/" + m],
			检出数之差: h1 - h2
		});
	}
	return table.length ? table : void 0;
}
// lib/types/kernel/style.js
/**
* Deterministic style checks for research prose.
*
* The checker is deliberately conservative: it flags the mechanical patterns
* that make AI-assisted research writing hard to read (defensive chains, vague
* attribution, false balance, absolute+disclaimer pairs, long sentences,
* jargon runs, term drift, duplicated sentences, missing connectives, vague
* quantifiers, hedge density, fake causal connectives, abstraction without an
* action). It never claims to judge scientific quality, and every issue is a
* warning that the author/reviewer can accept or override.
*
* The rules are heuristics, not a grammar checker. They are tuned for Chinese
* research prose with English terms; LaTeX commands and YAML frontmatter are
* stripped before matching so a paper's markup does not create false positives.
*/
const DEFENSIVE = /不代表|不构成|不意味着|不应视为|不表示|不认定|不保证|不能保证|不排除|不应被理解为/;
const DISCLAIMER = /不构成|不代表|不意味着|不应视为|不表示|不认定|不保证|不能保证|不排除|不应被理解为/;
const ABSOLUTE = /全面解决|彻底解决|显著提升|有效保障|必然|根治|消除|guaranteed|always|never|彻底/i;
const VAGUE_ATTRIBUTION = /相关研究|研究表明|业内|普遍认为|数据显示|实践证明|有学者|某平台|某企业|某机构|众所周知|一般认为/;
const FALSE_BALANCE = /但也要看到|不能一概而论|同时也要注意|需结合实际情况|另一方面|话虽如此|然而也需要/;
const CONNECTIVE = /因为|由于|所以|因此|但是|但|然而|不过|可是|而|如果|假如|若|虽然|尽管|于是|接着|然后|也就是说|换句话说|具体来说|比如|例如|譬如|这说明|这意味着|可见|总之|另外|同时|此外|反而|其实|既然|只要|除非/;
const CONCLUSION = /因此|所以|结论|我们选择|取舍|下一步|在本工作中|我们采用|最终|这表明|这说明|综上|我们的判断/;
const CAUSAL_PREMISE = /因为|由于|基于|鉴于|既然|由[^。]{0,20}导致|来自|源自/;
const CAUSAL_CONNECTIVE = /因此|从而|所以/;
const VAGUE_QUANTIFIER = /显著|明显|大幅|一定程度上|若干|一些|(?<!比)较[好强多少]/;
const ABSTRACT = /(?:[\u4e00-\u9fff]{1,4})(?:性|化|机制|体系|框架|路径|范式|表征|对齐|收敛|赋能|闭环|抓手)/;
const SOURCE = /\\cite|arxiv|doi|https?:\/\/|et al|20\d{2}|《|》|表\s*\d|图\s*\d|n\s*=|p\s*[<=]|置信|CI|数据集|报告|§/i;
const EVIDENCE = /%|pp|p\s*[<=]|CI|置信|检验|n\s*=|表\s*\d|图\s*\d|\d/;
const LIST_LINE = /^\s*(?:[-*+]\s|\d+[.)]\s|\||#{1,6}\s|```)/;
function countMatches(text, pattern) {
	const global = pattern.global ? pattern : new RegExp(pattern.source, `${pattern.flags}g`);
	return [...text.matchAll(global)].length;
}
function chineseChars(text) {
	return [...text].filter((char) => /[\u4e00-\u9fff]/.test(char)).length;
}
function wordCount(text) {
	return text.trim().split(/\s+/).filter(Boolean).length;
}
function excerpt$1(text, limit = 100) {
	const clean = text.replace(/\s+/g, " ").trim();
	return clean.length <= limit ? clean : `${clean.slice(0, limit)}…`;
}
const LIST_ITEM_START = /^\s*(?:[-*+]\s|\d+[.)]\s)/;
function splitParagraphs(text) {
	const chunks = [];
	const lines = text.split("\n");
	let buffer = [];
	let bufferLine = 1;
	const flush = () => {
		const body = buffer.join("\n");
		if (body.trim() !== "") chunks.push({
			text: body,
			line: bufferLine
		});
		buffer = [];
	};
	for (const [index, current] of lines.entries()) {
		if (/^#{1,6}\s/.test(current) || /^\s*\|.*\|\s*$/.test(current)) {
			flush();
			continue;
		}
		if (current.trim() === "") {
			flush();
			continue;
		}
		if (LIST_ITEM_START.test(current) && buffer.length > 0) flush();
		if (buffer.length === 0) bufferLine = index + 1;
		buffer.push(current);
	}
	flush();
	return chunks;
}
function splitSentences(text) {
	return text.split(/(?<=[。！？!?；;])|\n+/).map((item) => item.trim()).filter((item) => item !== "" && !/^#{1,6}\s/.test(item) && !/^\|/.test(item));
}
/** Nearest-rank percentile on a sorted copy; 0.9 gives the 90th percentile. */
function percentile(values, at) {
	if (values.length === 0) return 0;
	const sorted = [...values].sort((left, right) => left - right);
	return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(at * sorted.length) - 1))] ?? 0;
}
function profileOf(values) {
	return {
		median: percentile(values, .5),
		p90: percentile(values, .9),
		max: values.length === 0 ? 0 : Math.max(...values),
		over: 0
	};
}
function isList(text) {
	const lines = text.split("\n").filter((line) => line.trim() !== "");
	return lines.length > 0 && lines.filter((line) => LIST_LINE.test(line)).length >= Math.ceil(lines.length * .6);
}
function bigrams(text) {
	const normalized = text.replace(/[^\u4e00-\u9fffA-Za-z0-9]/g, "").toLowerCase();
	const grams = /* @__PURE__ */ new Set();
	for (let index = 0; index + 1 < normalized.length; index += 1) grams.add(normalized.slice(index, index + 2));
	return grams;
}
function jaccard(left, right) {
	if (left.size === 0 || right.size === 0) return 0;
	let intersection = 0;
	for (const gram of left) if (right.has(gram)) intersection += 1;
	return intersection / (left.size + right.size - intersection);
}
function stripMarkup(text, path) {
	let value = text;
	if (value.startsWith("---\n")) {
		const end = value.indexOf("\n---", 3);
		if (end >= 0) value = value.slice(0, end + 5).split("\n").map((line) => {
			if (line.trim() === "---") return "";
			if (/^[A-Za-z_][\w-]*:/.test(line)) return "";
			return line;
		}).join("\n") + value.slice(end + 5);
	}
	value = value.replace(/```[\s\S]*?```/g, (match) => "\n".repeat((match.match(/\n/g) ?? []).length));
	value = value.replace(/`[^`\n]+`/g, " code ");
	if (path?.endsWith(".tex") === true) {
		value = value.replace(/(^|[^\\])%.*/g, "$1");
		value = value.replace(/\\(?:begin|end)\{[^}]+\}/g, "\n");
		value = value.replace(/\\cite[a-zA-Z]*\*?(?:\[[^\]]*\])?\{[^}]*\}/g, " [cite] ");
		value = value.replace(/\\[a-zA-Z]+\*?(?:\[[^\]]*\])?\{([^{}]*)\}/g, "$1");
		value = value.replace(/\\[a-zA-Z]+/g, " ");
		value = value.replace(/\$[^$]*\$/g, " math ");
		value = value.replace(/\\\[[\s\S]*?\\\]/g, " math ");
	}
	return value;
}
function push(issues, counts, source, code, line, message, fix, at = 0) {
	issues.push({
		code,
		severity: "warning",
		line,
		message,
		excerpt: excerpt$1(source.slice(Math.max(0, at), at + 160)),
		fix
	});
	counts[code] = (counts[code] ?? 0) + 1;
}
/**
* Check one prose file. `path` only changes LaTeX handling; it is not used to
* whitelist rules. The returned issues are sorted by line.
*/
function checkStyle(text, options = {}) {
	const source = stripMarkup(text, options.path);
	const issues = [];
	const counts = {};
	const paragraphs = splitParagraphs(source);
	let sentenceTotal = 0;
	const allLengths = [];
	for (const paragraph of paragraphs) {
		const body = paragraph.text;
		if (body.trim().length < 20) continue;
		isList(body);
		const sentences = splitSentences(body);
		sentenceTotal += sentences.length;
		const startLine = paragraph.line;
		const defensive = countMatches(body, DEFENSIVE);
		if (defensive >= 3) push(issues, counts, body, "style.defensive_chain", startLine, `防御性否定密集（${String(defensive)} 处）`, "只保留与主张直接相关的一条；其余改成范围、条件或可测指标，不要连续否定。");
		for (const sentence of sentences) if (VAGUE_ATTRIBUTION.test(sentence) && !SOURCE.test(sentence)) {
			push(issues, counts, sentence, "style.vague_attribution", startLine, "模糊归因：没有作者/年份/表号/数据路径", "补作者-年份-表号/DOI/数据路径；查不到就删掉或写“未核验”。");
			break;
		}
		if (FALSE_BALANCE.test(body) && !CONCLUSION.test(body)) push(issues, counts, body, "style.false_balance", startLine, "过度平衡：只列“另一方面/不能一概而论”，没有取舍", "落到一个判断：因此我们选 X，不选 Y；把限制写成适用范围。");
		if (ABSOLUTE.test(body) && DISCLAIMER.test(body)) push(issues, counts, body, "style.absolute_disclaimer", startLine, "绝对化与免责并存", "把绝对化词改成范围 + 条件 + 可测指标；“不构成保证”不能替代证据。");
		let longSentences = 0;
		for (const sentence of sentences) {
			const zh = chineseChars(sentence);
			if (zh > 0) allLengths.push(zh);
			const clauses = countMatches(sentence, /由于|因为|因此|但是|然而|并且|同时|以及|如果|为了|从而|使得|在[^。]{0,20}下/g);
			if (!(zh > 90 || zh === 0 && wordCount(sentence) > 55 || clauses >= 5)) continue;
			longSentences += 1;
			if (longSentences > 2) continue;
			push(issues, counts, sentence, "style.sentence_too_long", startLine, `句子过长/从句过多（${String(zh)} 字，${String(clauses)} 个从句标记）`, "照示例段落拆：一句一个判断，背景、条件、例外各自成句。");
		}
		const abstract = countMatches(body, ABSTRACT);
		if (!EVIDENCE.test(body) && (abstract >= 7 || abstract >= 4 && chineseChars(body) > 100)) push(issues, counts, body, "style.jargon_run", startLine, `抽象术语密集（${String(abstract)} 个），缺少具体动作/数字`, "每个术语给一句定义或一个例子；加一个动作、数字、路径或对照。");
		let run = [];
		const flushRun = () => {
			if (run.length >= 3) push(issues, counts, run.join(" / "), "style.no_connective", startLine, `连续 ${String(run.length)} 句没有关系词（每句 ≥20 字）`, "补一个关系词（因为、所以、但是、例如、也就是说）或拆段；读者不该自己猜这两句是什么关系。");
			run = [];
		};
		for (const sentence of sentences) if (chineseChars(sentence) >= 20 && !CONNECTIVE.test(sentence)) run.push(sentence);
		else flushRun();
		flushRun();
		for (const sentence of sentences) if (VAGUE_QUANTIFIER.test(sentence) && !EVIDENCE.test(sentence)) {
			push(issues, counts, sentence, "style.vague_quantifier", startLine, "模糊量词：没有数字/分母/阈值", "换成数字、百分点、分母或阈值；没有测量就写“未测量”。");
			break;
		}
		const causal = countMatches(body, CAUSAL_CONNECTIVE);
		if (causal >= 3 && !CAUSAL_PREMISE.test(body)) push(issues, counts, body, "style.fake_causal", startLine, `因果连接词过多（${String(causal)} 处）且没有前提`, "补“因为/由于/基于”的前提，或删掉“因此/从而”。");
		let duplicates = 0;
		for (let index = 1; index < sentences.length; index += 1) {
			const left = sentences[index - 1] ?? "";
			const right = sentences[index] ?? "";
			if (left.length < 15 || right.length < 15) continue;
			if (jaccard(bigrams(left), bigrams(right)) < .6) continue;
			duplicates += 1;
			if (duplicates > 2) continue;
			push(issues, counts, `${left} / ${right}`, "style.duplicate_sentence", startLine, "相邻句高度重复/同义改写", "合并成一句，或删掉一句；同一概念不要换词重复。");
		}
	}
	const profile = profileOf(allLengths);
	const over = options.baseline === void 0 ? 0 : allLengths.filter((length) => length > options.baseline.p90 * 2).length;
	if (options.baseline !== void 0 && allLengths.length >= 8) {
		if (profile.p90 > options.baseline.p90 * 1.5) push(issues, counts, source, "style.length_drift", 1, `句长分布超出示例段落（本篇 p90 ${String(profile.p90)} 字，示例 p90 ${String(options.baseline.p90)} 字，示例来自 ${options.baseline.source}）`, "照示例段落写：把最长的几句拆开，或补连接词让读者一遍读得懂。");
	}
	issues.sort((left, right) => left.line - right.line);
	return {
		issues,
		counts,
		paragraphs: paragraphs.length,
		sentences: sentenceTotal,
		lengths: {
			...profile,
			over
		}
	};
}
[
	"写给隔了一段时间回来的同事。小问题直接答。汇报先说最影响决定的发现，再讲研究问题、实验结果（有数据时）、为什么这样判断、下一步。文档沿用原有章节。",
	"举一个具体场景讲清难处。数字和分母进对照表，正文用连贯的段落解释为何出现差异、另一种解释和检验办法。把限制写在它会改变判断的地方。",
	"术语沿用论文用词，有公认中译就用中文。术语第一次出现就给一句白话。新词先记入 other/assets/coined.md。"
].join("");
// lib/types/kernel/rebuild.js
const prose = /^(?:plan\.md|handoff\.md|literature\/(?:survey|novelty)\.md|claims\/claims\.yaml|paper\/main\.tex)$/;
const legacy = /^(?:route-card\.md|method\/|decisions\/|rejections\/)/;
const protectedData = /^(?:ledger\/|rulings\/|evidence\/|experiments\/|literature\/text\/|project\.yaml$|lessons\/|reviews\/)/;
const sensitive = /(?:^|\/)(?:\.git|\.secrets?|private|credentials?|\.env(?:\..*)?|node_modules)(?:\/|$)|\.(?:pem|key|pfx|kdbx)$/i;
const readable = /\.(?:md|tex|ya?ml|bib)$/i;
const draftRoot = "other/rebuild-drafts";
const digest = (data) => createHash("sha256").update(data).digest("hex");
async function inspectRebuild(root) {
	const files = [];
	const refs = /* @__PURE__ */ new Map();
	async function walk(dir) {
		const entries = await readdir(dir, { withFileTypes: true });
		for (const ent of entries.sort((a, b) => a.name.localeCompare(b.name, "en"))) {
			const path = join(dir, ent.name);
			const file = relative(root, path).split(sep).join("/");
			if (ent.isSymbolicLink() || sensitive.test(file) || /[\x00-\x1f\\]/.test(file)) {
				files.push({
					file,
					kind: "跳过",
					bytes: 0
				});
				continue;
			}
			if (ent.isDirectory()) {
				await walk(path);
				continue;
			}
			const st = await lstat(path);
			if (!st.isFile() || st.nlink !== 1) {
				files.push({
					file,
					kind: "跳过",
					bytes: 0
				});
				continue;
			}
			const kind = file.startsWith(draftRoot + "/") ? "草稿" : prose.test(file) ? "改写" : legacy.test(file) ? "核对旧稿" : protectedData.test(file) ? "保护" : "辅助材料";
			const item = {
				file,
				kind,
				bytes: st.size
			};
			files.push(item);
			if (!readable.test(file) || st.size > 4194304 || kind === "草稿") continue;
			const text = await readFile(path, "utf8");
			item.lines = text.split(/\r?\n/).length;
			for (const match of text.matchAll(/(?<![\w.-])(?:route-card\.md|(?:method|decisions)\/[\w.-]+\.(?:md|yaml))/g)) {
				if (match[0] === file) continue;
				const sources = refs.get(match[0]) ?? /* @__PURE__ */ new Set();
				refs.set(match[0], sources.add(file));
			}
			if (kind === "改写" || file === "README.md" || file === "other/assets/glossary.md") {
				const report = checkStyle(text, { path: file });
				item.warnings = report.issues.length;
				item.examples = report.issues.slice(0, 3).map((issue) => "L" + issue.line + " " + issue.message);
			}
		}
	}
	await walk(root);
	const drafts = new Set(files.filter((f) => f.kind === "草稿").map((f) => f.file));
	for (const f of files) if (prose.test(f.file)) f.draft = drafts.has(draftRoot + "/" + f.file + ".json");
	const counts = Object.fromEntries(Object.entries(Object.groupBy(files, (f) => f.kind)).map(([k, v]) => [k, v?.length]));
	return {
		summary: {
			scanned: files.length,
			counts,
			textFiles: files.filter((f) => f.lines !== void 0).length,
			current: files.filter((f) => f.kind === "改写" || f.file === "README.md" || f.file === "other/assets/glossary.md"),
			legacyReferences: [...refs].slice(0, 20).map(([file, from]) => ({
				file,
				from: [...from].slice(0, 4)
			})),
			skipped: files.filter((f) => f.kind === "跳过").slice(0, 10).map((f) => f.file),
			note: "扫描只给出目录、文本行数和文风线索。逐章核读后再判断取舍。旧稿被引用时保留来源。"
		},
		files
	};
}
async function checkedFile(root, file, creating = false) {
	let current = root;
	const parts = file.split("/");
	for (const [index, part] of parts.entries()) {
		if (!part || part === "." || part === ".." || /[:\\\0]/.test(part)) throw Error("材料路径无效");
		current = join(current, part);
		const last = index === parts.length - 1;
		let st;
		try {
			st = await lstat(current);
		} catch (e) {
			if (!creating || e.code !== "ENOENT") throw e;
			if (last) return current;
			await mkdir(current, { mode: 448 });
			st = await lstat(current);
		}
		if (st.isSymbolicLink() || (last ? !st.isFile() || st.nlink !== 1 || st.size > 8388608 : !st.isDirectory())) throw Error("请使用项目里的普通文本文件");
	}
	return current;
}
async function migrationText(root, file) {
	if (!readable.test(file) || sensitive.test(file) || !/^(?:README\.md$|route-card\.md$|method\/|decisions\/|comparisons\/|reviews\/|paper\/|other\/assets\/|literature\/|experiments\/[^/]+\/verdict\.md$)/.test(file)) throw Error("不支持的迁移来源");
	return readFile(await checkedFile(root, file), "utf8");
}
async function stageRewrite(root, file, content) {
	if (!prose.test(file) || !content.trim() || Buffer.byteLength(content) > 4194304) throw Error("只接收现有研究正文的完整草稿");
	const source = await readFile(await checkedFile(root, file));
	const name = draftRoot + "/" + file + ".json";
	const target = await checkedFile(root, name, true);
	const old = digest(source);
	const stored = JSON.stringify({
		file,
		before: old,
		content
	});
	try {
		await writeFile(target, stored, {
			flag: "wx",
			mode: 384
		});
	} catch (error) {
		if (error.code !== "EEXIST") throw error;
		if (await readFile(target, "utf8") !== stored) throw Error("已有不同草稿，请先核读并保留需要的修改，再处理 " + name);
	}
	return {
		file,
		draft: name,
		before: old,
		sha256: digest(content)
	};
}
// lib/types/codex/scope.js
function assertResearchTarget(root) {
	for (let dir = root;; dir = dirname(dir)) {
		if (existsSync(join(dir, ".codex-plugin", "plugin.json")) || existsSync(join(dir, "codex", ".codex-plugin", "plugin.json"))) throw Error("插件目录不能作为科研项目或工作区。请在科研目录操作。");
		if (dir === dirname(dir)) return;
	}
}
// lib/types/codex/reader.js
const sources = /* @__PURE__ */ new Set([
	"project.yaml",
	PLAN_PATH,
	HANDOFF_PATH,
	LEDGER_PATH,
	RULINGS_PATH,
	"claims/claims.yaml",
	"lessons/lessons.yaml",
	"evidence/frozen.yaml",
	"literature/survey.md",
	"literature/novelty.md",
	"literature/search-log.yaml"
]);
const experiment = /^experiments\/([a-zA-Z0-9_-][a-zA-Z0-9_.-]*)\/(results\.json|verdict\.md|prereg\.yaml)$/;
const note = /^other\/assets\/[\p{L}\p{N}_-][\p{L}\p{N}._ -]*\.md$/u;
async function checked(root, file, manifest = false, paper = false, internal = false) {
	if (internal ? ![".research-os/registry.yaml", "AGENTS.md"].includes(file) : manifest ? !/^experiments\/[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\/run\.yaml$/.test(file) : paper ? !/^literature\/text\/[a-zA-Z0-9._%()'!~+-]+\.txt$/.test(file) : !sources.has(file) && !experiment.test(file) && !note.test(file)) throw Error("不支持这个材料路径");
	let path = root;
	try {
		for (const part of file.split("/")) {
			path = join(path, part);
			const info = await lstat(path);
			if (info.isSymbolicLink()) throw Error("材料路径含链接");
			if (path === join(root, file)) {
				if (!info.isFile() || info.nlink !== 1 || info.size > 33554432) throw Error("需要独立的普通文件，最大 32 MiB");
			} else if (!info.isDirectory()) throw Error("无效目录");
		}
		return path;
	} catch (e) {
		if (e.code === "ENOENT") return null;
		throw e;
	}
}
function excerpt(value, limit = 560) {
	if (typeof value !== "string") return null;
	const text = value.trim();
	if (text.length <= limit) return text;
	const prefix = text.slice(0, limit);
	const stop = Math.max(prefix.lastIndexOf("。"), prefix.lastIndexOf("？"), prefix.lastIndexOf("\n"));
	return (stop > 0 ? prefix.slice(0, stop + 1) : prefix + "…") + "（节选）";
}
function mapping(x) {
	return !!x && typeof x === "object" && !Array.isArray(x);
}
async function locate(base, wanted) {
	let root = base;
	let id = wanted;
	if (!await checked(base, "project.yaml")) {
		const file = await checked(base, ".research-os/registry.yaml", false, false, true);
		if (!file) throw Error("请选择含 project.yaml 的项目目录或含登记表的研究工作区");
		const doc = load(await readFile(file, "utf8"));
		if (!mapping(doc) || !Array.isArray(doc.projects)) throw Error("无法读取项目登记表");
		const candidates = doc.projects.filter(mapping).filter((x) => x.lifecycle == null || x.lifecycle === "active").filter((x) => !wanted || x.id === wanted);
		if (candidates.length !== 1) throw Error("请指定唯一的在用项目。候选为 " + candidates.slice(0, 12).map((x) => excerpt(x.id, 60)).join("、"));
		const entry = candidates[0];
		if (typeof entry.root !== "string" || typeof entry.id !== "string") throw Error("项目登记不完整");
		id = entry.id;
		for (const part of entry.root.split(/[\\/]/)) {
			if (!part || part === "." || part === ".." || /[:\0]/.test(part)) throw Error("登记的路径无效");
			root = join(root, part);
			const info = await lstat(root);
			if (!info.isDirectory() || info.isSymbolicLink()) throw Error("项目路径含链接或不是目录");
		}
		root = await realpath(root);
		const rel = relative(base, root);
		if (!rel || isAbsolute(rel) || rel.split(sep)[0] === "..") throw Error("项目必须位于工作区内");
	}
	const project = await checked(root, "project.yaml");
	if (!project) throw Error("登记的项目缺少 project.yaml");
	const info = load(await readFile(project, "utf8"));
	if (!mapping(info) || typeof info.id !== "string" || !info.id || id && info.id !== id) throw Error("项目编号与登记不符");
	const guidance = await checked(base, "AGENTS.md", false, false, true);
	const review = guidance ? (await readFile(guidance, "utf8")).split(/\r?\n/).flatMap((line, i) => /简单基线.*(?:停止|转为|只有)|转.*评测贡献|放弃.*方向|只读摘要/.test(line) ? [{
		line: i + 1,
		text: excerpt(line, 260)
	}] : []).slice(0, 5) : [];
	return {
		root,
		id: info.id,
		instructionFile: guidance,
		review
	};
}
async function section(root, file, title) {
	if (!file.endsWith(".md") || !title.trim()) throw Error("需要 Markdown 文件名和章节号或标题");
	const path = await checked(root, file);
	if (!path) throw Error("该文档不存在");
	const lines = (await readFile(path, "utf8")).split(/\r?\n/);
	const headings = [];
	let fence = "";
	for (const [i, line] of lines.entries()) {
		const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
		if (marker) {
			if (!fence) fence = marker;
			else if (marker.startsWith(fence)) fence = "";
			continue;
		}
		const heading = /^(#{1,6})\s+(.+)$/.exec(line);
		if (!fence && heading) headings.push({
			i,
			level: heading[1].length,
			text: heading[2].trim()
		});
	}
	const targets = headings.filter((h) => h.text === title || h.text.split(/\s/)[0].replace(/[.、]$/, "") === title);
	if (targets.length !== 1) throw Error("请给出唯一章节号或完整标题。可查 " + headings.slice(0, 25).map((h) => excerpt(h.text, 65)).join("、"));
	const target = targets[0];
	const until = headings.find((h) => h.i > target.i && h.level <= target.level)?.i ?? lines.length;
	const body = [];
	let length = 0;
	for (let i = target.i; i < until && i < target.i + 60; i++) {
		length += lines[i].length + 1;
		if (length > 10500) break;
		body.push(lines[i]);
	}
	if (!body.length) throw Error("章节过长，请缩小范围");
	return {
		file,
		from: target.i + 1,
		to: target.i + body.length,
		lines: body,
		continueAt: target.i + body.length < until ? target.i + body.length + 1 : null
	};
}
const sha256 = /^[a-f0-9]{64}$/i;
function select(value, pointer) {
	for (const part of pointer.slice(1).split("/")) {
		const key = part.replaceAll("~1", "/").replaceAll("~0", "~");
		if (!value || typeof value !== "object" || !Object.hasOwn(value, key)) throw Error("没有这个字段");
		value = value[key];
	}
	return value;
}
function missingCombinations(names) {
	const tokens = names.map((name) => name.split(/([_-])/));
	const gaps = /* @__PURE__ */ new Map();
	for (const [i, base] of tokens.entries()) {
		const variants = tokens.flatMap((other, j) => {
			if (other.length !== base.length || i === j) return [];
			const diffs = base.flatMap((word, k) => word === other[k] ? [] : [k]);
			return diffs.length === 1 && diffs[0] % 2 === 0 ? [{
				j,
				k: diffs[0]
			}] : [];
		});
		for (const a of variants) for (const b of variants) {
			if (a.j >= b.j || a.k === b.k) continue;
			const missing = [...base];
			missing[a.k] = tokens[a.j][a.k];
			missing[b.k] = tokens[b.j][b.k];
			const absentName = missing.join("");
			if (!names.includes(absentName)) gaps.set(absentName, {
				observed: [
					names[i],
					names[a.j],
					names[b.j]
				],
				absentName
			});
			if (gaps.size >= 6) return [...gaps.values()];
		}
	}
	return [...gaps.values()];
}
function compare(payload, pointer, prereg) {
	if (!/^\/metrics(?:\/|$)/.test(pointer)) throw Error("请选择 /metrics 下的方法对照");
	const obj = select(payload, pointer);
	if (!mapping(obj)) throw Error("请选择包含多个方法的指标组");
	const rows = Object.entries(obj).filter((e) => mapping(e[1]) && Object.values(e[1]).some(Number.isFinite));
	if (rows.length < 2 || rows.length > 40) throw Error("请选择含 2 至 40 行数值结果的指标组");
	const names = rows.map(([name]) => name);
	const metrics = [...new Set(rows.flatMap(([, row]) => Object.keys(row).filter((k) => Number.isFinite(row[k]))))];
	if (metrics.length > 32 || [...names, ...metrics].some((s) => s.length > 160)) throw Error("请缩小对照范围");
	const cell = (s) => s.replace(/[\r\n]+/g, " ").replaceAll("|", "\\|");
	const line = (items) => "| " + items.map(cell).join(" | ") + " |";
	const table = [
		line(["方法", ...metrics]),
		line(["---", ...metrics.map(() => "---:")]),
		...rows.map(([name, row]) => line([name, ...metrics.map((k) => Number.isFinite(row[k]) ? String(row[k]) : "—")]))
	];
	const matched = [prereg?.methods, prereg?.baselines].flatMap((x) => Array.isArray(x) ? x : []).flatMap((entry) => {
		const text = typeof entry === "string" ? entry : mapping(entry) ? entry.description : null;
		const id = mapping(entry) ? entry.id ?? entry.name : typeof text === "string" ? text.trim().split(/[\s:：]/)[0] : null;
		return typeof id === "string" && names.includes(id) && typeof text === "string" ? [{
			id,
			description: excerpt(text, 220)
		}] : [];
	});
	const limits = metrics.flatMap((metric) => {
		const direction = /^(tpr|recall|accuracy|precision)(_|$)/i.test(metric) ? 1 : /^(fpr|fnr|error_rate)(_|$)/i.test(metric) ? -1 : 0;
		if (!direction) return [];
		const rates = rows.flatMap(([name, row]) => {
			const value = row[metric];
			return typeof value === "number" && Number.isFinite(value) ? [{
				name,
				value
			}] : [];
		});
		if (!rates.length || rates.some((r) => r.value < 0 || r.value > 1)) return [];
		const best = rates.reduce((a, b) => direction * a.value > direction * b.value ? a : b);
		return [{
			metric,
			methods: rates.filter((r) => r.value === best.value).map((r) => r.name).slice(0, 6),
			observed: best.value,
			bestPossible: direction === 1 ? 1 : 0,
			maxChangeInPercentagePoints: (direction === 1 ? 1 - best.value : best.value) * 100
		}];
	});
	return {
		pointer,
		table,
		nameClues: missingCombinations(names),
		protocol: {
			source: "prereg.yaml",
			support: excerpt(prereg?.support_threshold, 480),
			methodsWithResultRows: matched.slice(0, 14),
			moreMatches: matched.length > 14
		},
		rateLimits: limits.length ? {
			assumption: "假设这些指标按 0 到 1 记。按列中最优值计算还能改善多少个百分点。请先核对它是否就是原判据指定的对照和分母。",
			columns: limits.slice(0, 6)
		} : void 0,
		note: "只列本组有数值的行和列。横线表示没有数值。名称暗示的组合需核对实验设计和别名，不能凭名称断定没有做过。"
	};
}
async function experimentInfo(root, id, current, pointer, methods) {
	const dir = "experiments/" + id + "/";
	const warnings = [];
	const verdict = await checked(root, dir + "verdict.md");
	const front = verdict ? splitFrontmatter(await readFile(verdict, "utf8")) : null;
	const data = front?.data;
	if (!data || !front?.present || front.errors.length) warnings.push("判决缺失或格式有误");
	if (data?.experiment && data.experiment !== id) warnings.push("判决中的实验名称与目录不符");
	async function yaml(file) {
		const path = await checked(root, dir + file, file === "run.yaml");
		if (!path) return null;
		try {
			const x = load(await readFile(path, "utf8"));
			if (mapping(x)) return x;
		} catch {}
		warnings.push(file + " 无法解析");
		return null;
	}
	const prereg = await yaml("prereg.yaml");
	if (!prereg) warnings.push("未读到预注册");
	if (prereg?.id && prereg.id !== id) warnings.push("预注册中的实验名称与目录不符");
	const version = (x) => typeof x === "number" && Number.isSafeInteger(x) ? x : null;
	const registered = version(prereg?.based_on_plan);
	const judged = version(data?.based_on_plan);
	if (registered !== null && judged !== null && registered !== judged) warnings.push("判决和预注册依据的方案版本不同");
	const based = judged ?? registered;
	const run = await yaml("run.yaml");
	const result = dir + "results.json";
	const outputs = Array.isArray(run?.outputs) ? run.outputs.filter(mapping).filter((o) => o.path === result) : [];
	const expected = outputs.length === 1 ? outputs[0].sha256 : null;
	let resultCheck = "运行记录没有唯一可核对的结果指纹";
	let datasetSha256 = null;
	let resultPlan = null;
	let verified;
	const resultPath = await checked(root, result);
	if (!resultPath) resultCheck = "结果文件缺失";
	else if (run?.experiment !== id && run?.experiment != null) resultCheck = "运行记录中的实验名称与目录不符";
	else if (typeof expected === "string" && sha256.test(expected)) {
		if ((await lstat(resultPath)).size > 8388608) resultCheck = "结果文件过大，未核对";
		else {
			const bytes = await readFile(resultPath);
			if (createHash("sha256").update(bytes).digest("hex") !== expected.toLowerCase()) resultCheck = "结果文件与运行记录不符";
			else {
				resultCheck = "结果文件与运行记录一致";
				try {
					const payload = JSON.parse(bytes.toString("utf8"));
					if (!mapping(payload) || payload.experiment != null && payload.experiment !== id) warnings.push("结果内容无法对应当前实验");
					else {
						verified = payload;
						resultPlan = version(payload.based_on_plan);
						const fingerprint = mapping(payload.data) ? payload.data.dataset_sha256 : null;
						if (typeof fingerprint === "string" && sha256.test(fingerprint)) datasetSha256 = fingerprint.toLowerCase();
					}
				} catch {
					warnings.push("结果内容无法解析");
				}
			}
		}
	}
	if (resultPlan !== null && based !== null && resultPlan !== based) warnings.push("结果与判决或预注册的方案版本不同");
	if ([based, resultPlan].some((v) => v !== null && current !== null && v !== current)) warnings.push("按原方案解释，当前方案已变化");
	if (run && run.exit_code !== 0) warnings.push("运行未成功或缺少退出状态");
	if (pointer && !verified) throw Error("无法提取可信对照表，请先用 --experiment 核对结果来源");
	return {
		id,
		registered,
		judged,
		resultPlan,
		datasetSha256,
		question: excerpt(prereg?.question, pointer ? 600 : 260),
		matched: verified && !pointer ? recordedPairs(verified) : void 0,
		comparison: pointer ? methods ? pair(verified, select(verified, pointer), pointer, methods) : compare(verified, pointer, prereg) : void 0,
		verdict: excerpt(data?.verdict, 40),
		explanation: excerpt(data?.mechanism, 360),
		result,
		resultCheck,
		warnings
	};
}
function activity(events) {
	const edits = /* @__PURE__ */ new Map();
	const runs = /* @__PURE__ */ new Map();
	const amendments = [];
	for (const e of events) {
		if (e.type === "plan.amend") amendments.push({
			ts: e.ts,
			from: e.data?.from,
			to: e.data?.to
		});
		if (e.type === "run.execute" && typeof e.data?.experiment === "string") {
			const id = e.data.experiment;
			const row = runs.get(id) ?? {
				id,
				attempts: 0,
				succeeded: 0
			};
			row.attempts++;
			if (e.data.exit_code === 0 && !e.data.timed_out) row.succeeded++;
			runs.set(id, row);
		}
		for (const file of new Set(e.generated)) {
			const match = experiment.exec(file);
			if (match?.[2] !== "verdict.md" || e.type !== "artifact.write") continue;
			const id = match[1];
			edits.set(id, {
				ts: e.ts,
				generated: [file],
				writes: (edits.get(id)?.writes ?? 0) + 1
			});
		}
	}
	return {
		verdicts: [...edits].sort((a, b) => Date.parse(b[1].ts) - Date.parse(a[1].ts)),
		runs: [...runs.values()],
		amendments
	};
}
function sinceTime(value) {
	if (!value || !/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value.slice(0, 10)).toISOString().slice(0, 10) !== value.slice(0, 10)) throw Error("请给出含时区的起点，例如 2026-12-21T09:00:00+08:00");
	return Date.parse(value);
}
async function overview(root, since, experimentId, pointer, methods) {
	const get = (file) => checked(root, file);
	const project = await get("project.yaml");
	if (!project) throw Error("缺少 project.yaml");
	const { stage, id, updated } = load(await readFile(project, "utf8"));
	if (stage !== "frame" && stage !== "prove" && stage !== "present") throw Error("项目阶段无效");
	const plan = await get(PLAN_PATH);
	const front = plan ? splitFrontmatter(await readFile(plan, "utf8")) : null;
	const version = typeof front?.data.version === "number" ? front.data.version : null;
	if (experimentId !== void 0) return {
		currentPlan: version,
		...await experimentInfo(root, experimentId, version, pointer, methods)
	};
	const history = await get("ledger/events.jsonl") ? await readEvents(root, MAX_LEDGER_READ) : null;
	const warnings = [];
	if (version === null) warnings.push("方案缺失或版本无法识别");
	const events = history?.events.filter((e) => Number.isFinite(Date.parse(e.ts))) ?? [];
	const incomplete = !history?.exists || history.malformed || !events.length || events.length !== history.total;
	if (incomplete) warnings.push("账本缺失或不完整，不能据此确认全部变化");
	if (history && history.total > history.events.length) warnings.push("只覆盖账本末尾 " + history.events.length + " 条");
	const changes = activity(since === void 0 ? events : events.filter((e) => Date.parse(e.ts) >= since));
	if (since !== void 0) return {
		since: new Date(since).toISOString(),
		currentPlan: version,
		warnings,
		amendments: changes.amendments,
		runs: changes.runs,
		verdicts: changes.verdicts.map(([id, edit]) => ({
			id,
			...edit
		}))
	};
	const decisions = await get("rulings/rulings.yaml") ? await readRulings(root) : null;
	const session = await get("handoff.md") ? await readHandoff(root) : null;
	if (decisions?.rulings.some((r) => r.source === "back" && !r.dropped && !r.supersededBy)) warnings.push("有旧版回退记录待本人核对。请用 ros-rule 查看原话，不沿用旧版派生约束。");
	const h = session?.handoff;
	if (!decisions?.present || decisions.parseErrors) warnings.push("裁决记录缺失或无法解析");
	if (!h) warnings.push("交接缺失或无法解析");
	const age = h && handoffAge(h, {
		stage,
		planVersion: version,
		events: history?.events ?? [],
		total: history?.total ?? 0
	});
	if (age) warnings.push(...age.reasons);
	const later = h && history?.events.filter((e) => Date.parse(e.ts) > Date.parse(h.at) && e.generated?.some((p) => p !== "handoff.md"));
	if (later?.length) warnings.push("交接后有材料变动，请先核对来源");
	const outdated = !!(incomplete || age?.stale || later?.length || version === null || !h || !Number.isFinite(Date.parse(h.at)) || h.planVersion !== version);
	const recent = changes.verdicts.slice(0, 3);
	const recentExperiments = await Promise.all(recent.map(([id]) => experimentInfo(root, id, version)));
	const datasets = /* @__PURE__ */ new Map();
	for (const { id, datasetSha256 } of recentExperiments) if (datasetSha256) datasets.set(datasetSha256, [...datasets.get(datasetSha256) ?? [], id]);
	const sharedDatasets = [...datasets.values()].filter((group) => group.length > 1);
	if (sharedDatasets.length) warnings.push("部分实验记录了相同的数据集指纹。比较方法时可对照，统计独立数据来源时请合并。");
	return {
		"project.yaml": {
			id,
			stage,
			updated
		},
		[PLAN_PATH]: front && {
			version,
			as_of: front.data.as_of,
			problem: excerpt(front.data.problem),
			claim: excerpt(front.data.claim)
		},
		[RULINGS_PATH]: decisions && decisions.rulings.filter(isActiveRuling).map((r) => ({
			scope: r.scope,
			quote: r.quote
		})),
		[HANDOFF_PATH]: h ? {
			at: h.at,
			plan_version: h.planVersion,
			stage: h.stage,
			progress: excerpt(handoffProgress(h.text)),
			open: h.open.slice(0, 4).map((item) => excerpt(item, 300)),
			previousSuggestion: outdated ? null : excerpt(h.next)
		} : null,
		[LEDGER_PATH]: history && recent.map(([, edit]) => edit),
		recentExperiments,
		sharedDatasets,
		warnings
	};
}
function offset(value) {
	if (value === void 0) return 0;
	if (!/^[1-9]\d{0,7}$/.test(value)) throw Error("请从 1 开始指定位置");
	return Number(value) - 1;
}
async function paperPath(root, ref) {
	const key = paperKey(ref);
	if (!key || key.length > 210) return null;
	return checked(root, "literature/text/" + key + ".txt", false, true);
}
async function paper(root, ref, start) {
	const path = await paperPath(root, ref);
	if (!path) throw Error("缺少可核对的本地文本。先查公开版本，仍缺关键正文时请研究者提供该论文。");
	const text = await readFile(path, "utf8");
	if (start >= text.length) throw Error("起点超出正文或文本为空");
	let end = Math.min(start + 9200, text.length);
	if (end < text.length && /[\uD800-\uDBFF]/.test(text[end - 1])) end--;
	return {
		ref,
		sha256: createHash("sha256").update(text).digest("hex"),
		start: start + 1,
		next: end < text.length ? end + 1 : null,
		text: text.slice(start, end)
	};
}
async function literature(root, start) {
	const log = await checked(root, "literature/search-log.yaml");
	const notes = await checked(root, "literature/novelty.md");
	const survey = await checked(root, "literature/survey.md");
	const data = log ? load(await readFile(log, "utf8")) : {};
	if (!mapping(data)) throw Error("检索记录格式有误");
	const front = async (file) => file ? splitFrontmatter(await readFile(file, "utf8")).data : {};
	const novelty = await front(notes);
	const baselines = (await front(survey)).baselines;
	const rows = (x) => Array.isArray(x) ? x.map((a) => typeof a === "string" ? { ref: a } : a).filter(mapping) : [];
	const included = rows(data.included);
	const queries = rows(data.queries);
	const byKey = /* @__PURE__ */ new Map();
	const warnings = [];
	if (!log) warnings.push("没有检索记录");
	if (data.prior_log || data.prior) warnings.push("只统计当前检索记录，未计入更早的轮次");
	for (const entry of [...rows(novelty.neighbors), ...included]) {
		const ref = typeof entry.ref === "string" ? entry.ref.trim() : "";
		if (!ref || ref.startsWith("literature/")) continue;
		const key = paperKey(ref) ?? ref;
		byKey.set(key, {
			...byKey.get(key),
			...entry
		});
	}
	const sources = [...new Set([...Array.isArray(data.sources) ? data.sources : [], ...queries.map((x) => x.source)].filter((x) => typeof x === "string" && x))];
	if (sources.length && sources.every((s) => /^arxiv(?:[- ]api)?$/i.test(s))) warnings.push("本轮只记录了 arXiv 检索。按方法和任务另查会议与期刊，逐篇核对发表版本。");
	const items = [...byKey.values()];
	if (start && start >= items.length) throw Error("起点超出检索记录");
	const papers = [];
	for (const x of items.slice(start, start + 12)) {
		const ref = String(x.ref).trim();
		const path = await paperPath(root, ref);
		const localText = !!path && (await lstat(path)).size > 0;
		papers.push({
			ref: excerpt(ref, 230),
			title: excerpt(x.title, 190),
			neighbor: excerpt(x.type, 10),
			loggedDepth: excerpt(x.depth, 24),
			localText,
			venueInLog: excerpt(x.venue, 100),
			doiInLog: excerpt(x.doi, 120),
			needsReading: !localText || x.depth !== "full"
		});
	}
	return {
		sources: sources.slice(0, 20).map((s) => excerpt(s, 80)),
		queries: queries.length,
		included: included.length,
		loggedFull: included.filter((x) => x.depth === "full").length,
		byOrigin: Object.fromEntries(Object.entries(Object.groupBy(included, (row) => excerpt(row.source, 80) ?? "未注明")).slice(0, 20).map(([key, rows]) => [key, rows?.length])),
		baselinesInSurvey: Array.isArray(baselines) ? baselines.length : null,
		papers,
		next: start + papers.length < items.length ? start + papers.length + 1 : null,
		warnings,
		note: "记录的阅读深度与本地文本分开列出。PDF、旧检索和公开版本需另查。缺关键全文时说明题名、链接和影响判断的具体问题，向研究者索取。"
	};
}
async function main([dir, file, start, end, ...extra]) {
	if (!dir || (file === "--pair" ? ![2, 3].includes(extra.length) : extra.length)) throw Error("用法：reader.mjs 材料目录 [文件 [起行 终行 | JSON指针]]");
	const base = resolve(dir);
	if (!(await lstat(base)).isDirectory()) throw Error("请选择普通目录");
	const root = await realpath(base);
	if (file === void 0) return overview(root);
	if (file === "--locate" && end === void 0) return locate(root, start);
	if (file === "--rebuild" && end === void 0) {
		const { summary, files } = await inspectRebuild(root);
		if (!start) return summary;
		const index = offset(start);
		if (index >= files.length) throw Error("起点超过材料数量");
		const items = files.slice(index, index + 32);
		return {
			items,
			next: index + items.length < files.length ? index + items.length + 1 : null
		};
	}
	if (file === "--legacy" && start) {
		const text = await migrationText(root, start);
		const from = offset(end);
		const all = text.split(/\r?\n/);
		if (from >= all.length) throw Error("起点超出材料范围");
		const lines = all.slice(from, from + 60);
		while (lines.length > 1 && JSON.stringify(lines).length > 12e3) lines.pop();
		return {
			file: start,
			from: from + 1,
			lines,
			next: from + lines.length < all.length ? from + lines.length + 1 : null
		};
	}
	if (file === "--section" && start && end) return section(root, start, end);
	if (file === "--snapshot" && start === void 0) {
		const files = [
			"project.yaml",
			PLAN_PATH,
			HANDOFF_PATH,
			RULINGS_PATH,
			"claims/claims.yaml",
			"evidence/frozen.yaml",
			LEDGER_PATH
		];
		const parts = [];
		for (const name of files) {
			const path = await checked(root, name);
			if (path && name === "ledger/events.jsonl") {
				const lines = (await readFile(path, "utf8")).split(/\r?\n/).filter((line) => {
					if (!line) return false;
					try {
						return JSON.parse(line)?.type !== "skill.start";
					} catch {
						return true;
					}
				});
				parts.push(createHash("sha256").update(lines.join("\n")).digest("hex"));
			} else parts.push(path ? createHash("sha256").update(await readFile(path)).digest("hex") : null);
		}
		return { snapshot: createHash("sha256").update(JSON.stringify(parts)).digest("hex") };
	}
	if (file === "--literature" && end === void 0) return literature(root, offset(start));
	if (file === "--paper" && start) return paper(root, start, offset(end));
	if (file === "--since" && end === void 0) return overview(root, sinceTime(start));
	if (file === "--experiment" && start && end === void 0) return overview(root, void 0, start);
	if (file === "--compare" && start && end) return overview(root, void 0, start, end);
	if (file === "--pair" && start && end) return overview(root, void 0, start, end, extra);
	const path = await checked(root, file);
	if (!path) throw Error("材料不存在");
	const text = await readFile(path, "utf8");
	if (file.endsWith(".json") && start?.startsWith("/") && end === void 0) {
		const value = select(JSON.parse(text), start);
		if (value && typeof value === "object" && JSON.stringify(value, null, 2).length > 13e3) {
			const keys = Object.keys(value);
			const children = keys.slice(0, 32).filter((key) => key.length <= 120).map((key) => {
				const child = value[key];
				return {
					pointer: start + "/" + key.replaceAll("~", "~0").replaceAll("/", "~1"),
					entries: child && typeof child === "object" ? Object.keys(child).length : void 0
				};
			});
			return {
				file,
				pointer: start,
				indexOnly: true,
				count: keys.length,
				children,
				next: "这是字段索引。按子路径读取数值，成组方法用 --compare 实验名 子路径，两种方法用 --pair 实验名 子路径 方法甲 方法乙。"
			};
		}
		return {
			file,
			pointer: start,
			value
		};
	}
	const lines = text.split(/\r?\n/);
	const from = Number(start ?? 1);
	const to = Number(end ?? from + 19);
	if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from < 1 || from > lines.length || to < from || to - from >= 60) throw Error("请指定有效行号，每次最多 60 行");
	const selected = lines.slice(from - 1, to);
	while (selected.length > 1 && JSON.stringify(selected).length > 12500) selected.pop();
	return {
		file,
		from,
		to: from + selected.length - 1,
		lines: selected,
		continueAt: selected.length < Math.min(lines.length, to) - from + 1 ? from + selected.length : void 0
	};
}
async function readMaterial(args) {
	const data = await main(args);
	if (JSON.stringify(data, null, 2).length > 16e3) throw Error("内容过长，请缩小行号范围或指定更具体的 JSON 指针");
	return data;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) try {
	console.log(JSON.stringify(await readMaterial(process.argv.slice(2)), null, 2));
} catch (e) {
	console.error(e instanceof Error ? e.message : "材料无法读取");
	process.exitCode = 1;
}
export { assertResearchTarget, readMaterial, stageRewrite };
