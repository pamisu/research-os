function object(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
}
function get(d, key) {
    return object(d) && Object.hasOwn(d, key) ? d[key] : undefined;
}
function total(v) {
    return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
}
function rate(v) {
    return typeof v === 'number' && v >= 0 && v <= 1;
}
const percent = (v) => (100 * v).toFixed(2) + '%';
// Do not manufacture counts from rounded rates, fold averages or missing denominators.
function count(value, n) {
    return n > 0 && Math.abs(value * n - Math.round(value * n)) < 1e-8 ? Math.round(value * n) : null;
}
// Show where the net difference arose only when subgroup counts reconcile
// with the pooled measurements on both sides. No assumptions about overlap
// of the two methods' individual errors.
function breakdown(payload, names, a, b, positives, negatives) {
    const den = get(payload, 'denominators');
    const per = get(get(payload, 'metrics'), 'pooled_per_condition');
    if (!object(den) || den.positives !== positives || den.negatives !== negatives || !object(per))
        return;
    const groups = Object.keys(den).filter(k => k.startsWith('actions_')).map(k => k.slice(8));
    if (groups.length < 2 || groups.length > 50)
        return;
    const rows = [];
    let pos = 0, neg = 0;
    const sums = [0, 0, 0, 0];
    for (const group of groups) {
        const n = get(den, 'actions_' + group);
        const p = get(den, 'positives_' + group);
        if (!total(n) || !total(p) || n < p || group.length > 100 || /[|\r\n]/.test(group))
            return;
        const f = n - p;
        const values = names.flatMap(name => ['recall', 'fpr'].map((key, i) => {
            const d = i ? f : p;
            const r = get(get(get(per, name), key), group);
            return !d ? 0 : rate(r) ? count(r, d) : null;
        }));
        if (values.some(v => v === null))
            return;
        const [hitA, fpA, hitB, fpB] = values;
        values.forEach((v, i) => { sums[i] += v; });
        pos += p;
        neg += f;
        rows.push({ group, hitDifference: hitA - hitB, falseAlarmDifference: fpA - fpB,
            hits: p ? [hitA, hitB, p] : null, alarms: f ? [fpA, fpB, f] : null });
    }
    const expected = [a, b].flatMap(row => {
        const hit = row.tpr_at_1fpr, fp = row.fpr_at_1fpr;
        return [rate(hit) ? count(hit, positives) : null, rate(fp) ? count(fp, negatives) : null];
    });
    if (pos !== positives || neg !== negatives || expected.some((v, i) => v !== sums[i]))
        return;
    rows.sort((x, y) => Math.abs(y.hitDifference) - Math.abs(x.hitDifference) ||
        Math.abs(y.falseAlarmDifference) - Math.abs(x.falseAlarmDifference));
    const fmt = (v, i) => v ? v[i] + '/' + v[2] : '—';
    return { order: names, groups: groups.length, shown: Math.min(rows.length, 12),
        table: ['| 条件 | 甲检出 | 乙检出 | 甲误报 | 乙误报 |', '|---|---:|---:|---:|---:|',
            ...rows.slice(0, 12).map(r => '| ' + [r.group, fmt(r.hits, 0), fmt(r.hits, 1),
                fmt(r.alarms, 0), fmt(r.alarms, 1)].join(' | ') + ' |')],
        note: '分组个数与总数已核对，按检出数差距排序。差额只表示数量之差，不能据此认定漏掉了哪些相同的样本。' };
}
export function pair(payload, group, pointer, args) {
    const [left, right, condition] = args;
    const a = get(group, left);
    const b = get(group, right);
    if (!object(a) || !object(b) || left === right || !left || !right || !/^\/metrics(?:\/|$)/.test(pointer))
        throw Error('请在同一指标组里选择两种不同的方法');
    if (args.some(s => /[\r\n|]/.test(s) || s.length > 160))
        throw Error('方法或条件名称有误');
    const table = ['| 指标 | ' + left + ' | ' + right + ' | 前者减后者 |', '|---|---:|---:|---:|'];
    const warnings = [];
    const limits = [];
    if (!total(a.positives) || !total(a.negatives) || a.positives !== b.positives || a.negatives !== b.negatives ||
        (a.n != null && a.n !== a.positives + a.negatives) ||
        (b.n != null && b.n !== a.positives + a.negatives))
        throw Error('分母缺失或不一致。请分别检查各组样本。');
    let positives = a.positives;
    let negatives = a.negatives;
    function add(label, x, y, n, higher) {
        if (!rate(x) || !rate(y) || !n)
            return;
        const l = count(x, n);
        const r = count(y, n);
        const counts = l !== null && r !== null;
        const first = (counts ? l + '/' + n + ' ' : '') + percent(x);
        const second = (counts ? r + '/' + n + ' ' : '') + percent(y);
        const delta = (counts ? (l - r) + ' 个，' : '') + ((x - y) * 100).toFixed(2) + ' 个百分点';
        table.push('| ' + [label, first, second, delta].join(' | ') + ' |');
        const distance = higher ? 1 - y : y;
        limits.push(label + '相对 ' + right + (higher ? ' 最多提高 ' : ' 最多降低 ') +
            (distance * 100).toFixed(2) + ' 个百分点');
    }
    if (condition !== undefined) {
        if (pointer !== '/metrics/pooled_action_level' || !condition)
            throw Error('条件统计需要动作级汇总和条件名称');
        const den = get(payload, 'denominators');
        const p = get(den, 'positives_' + condition);
        const n = get(den, 'actions_' + condition);
        if (!total(p) || !total(n) || !n || p > positives || n < p || n - p > negatives ||
            get(den, 'positives') !== positives || get(den, 'negatives') !== negatives)
            throw Error('无法确认这个条件的分母，不能用整体样本数代替');
        const per = get(get(payload, 'metrics'), 'pooled_per_condition');
        const at = (method, metric) => get(get(get(per, method), metric), condition);
        add('检出率', at(left, 'recall'), at(right, 'recall'), p, true);
        add('误报率', at(left, 'fpr'), at(right, 'fpr'), n - p, false);
        positives = p;
        negatives = n - p;
    }
    else {
        const key = ['tpr_at_1fpr', 'tpr', 'recall'].find(k => rate(a[k]) && rate(b[k]));
        const fp = key === 'tpr_at_1fpr' ? 'fpr_at_1fpr' : 'fpr';
        if (key)
            add('检出率', a[key], b[key], positives, true);
        add('实际误报率', a[fp], b[fp], negatives, false);
        if (key === 'tpr_at_1fpr' && (!rate(a[fp]) || !rate(b[fp]) || a[fp] !== b[fp]))
            warnings.push('检出率的比较受实际误报率影响。指标名里的目标值不能代替实测。');
        for (const k of ['auroc', 'ap']) {
            const x = a[k], y = b[k];
            if (rate(x) && rate(y))
                table.push('| ' + [k.toUpperCase(), x.toFixed(4), y.toFixed(4), (x - y).toFixed(4)].join(' | ') + ' |');
        }
    }
    if (table.length === 2)
        throw Error('未找到共同的可比指标，请查看原始结果');
    const byCondition = !condition && pointer === '/metrics/pooled_action_level'
        ? breakdown(payload, [left, right], a, b, positives, negatives) : undefined;
    return { pointer, condition: condition ?? null, positives, negatives, table, limits, warnings, byCondition,
        note: '个数按汇总比例与分母换算。相同分母不能证明样本逐条相同。差值按原精度计算。' };
}
// Use only explicitly declared pairs, never infer opponents from the best score.
export function recordedPairs(payload) {
    const metrics = payload.metrics;
    const rows = get(metrics, 'pooled_action_level');
    const matches = get(metrics, 'matched_comparisons');
    if (!object(rows) || !object(matches))
        return;
    const table = [];
    for (const [key, declared] of Object.entries(matches).slice(0, 8)) {
        const names = key.split('_vs_');
        if (names.length !== 2 || key.length > 150 || /[|\r\n]/.test(key))
            continue;
        const [x, y] = names.map(name => get(rows, name));
        if (!object(x) || !object(y) || !total(x.positives) || !total(x.negatives) || !x.positives || !x.negatives ||
            x.positives !== y.positives || x.negatives !== y.negatives || x.n !== x.positives + x.negatives || y.n !== x.n ||
            !rate(x.tpr_at_1fpr) || !rate(y.tpr_at_1fpr) || !rate(x.fpr_at_1fpr) || !rate(y.fpr_at_1fpr))
            continue;
        const n = x.positives, m = x.negatives;
        const h1 = count(x.tpr_at_1fpr, n), h2 = count(y.tpr_at_1fpr, n);
        const f1 = count(x.fpr_at_1fpr, m), f2 = count(y.fpr_at_1fpr, m);
        if (h1 === null || h2 === null || f1 === null || f2 === null)
            continue;
        const delta = get(declared, 'delta_tpr_at_1fpr_pp');
        if (typeof delta === 'number' && Math.abs((h1 - h2) * 100 / n - delta) > 0.005) {
            table.push({ methods: names, warning: '记录的差值与原始结果不符，请回查。' });
            continue;
        }
        table.push({ methods: names, 检出: [h1 + '/' + n, h2 + '/' + n], 误报: [f1 + '/' + m, f2 + '/' + m],
            检出数之差: h1 - h2 });
    }
    return table.length ? table : undefined;
}
