// Analyse d'une expression crontab standard (5 champs) : validation, description en français,
// prochaines exécutions (heure locale du navigateur).

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const DAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const MONTH_NAMES = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAY_NAMES = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

const MACROS = {
    "@yearly": "0 0 1 1 *",
    "@annually": "0 0 1 1 *",
    "@monthly": "0 0 1 * *",
    "@weekly": "0 0 * * 0",
    "@daily": "0 0 * * *",
    "@midnight": "0 0 * * *",
    "@hourly": "0 * * * *",
};

export const FIELDS = [
    { key: "minute", label: "Minute", min: 0, max: 59 },
    { key: "hour", label: "Heure", min: 0, max: 23 },
    { key: "dom", label: "Jour du mois", min: 1, max: 31 },
    { key: "month", label: "Mois", min: 1, max: 12, names: MONTH_NAMES, offset: 1 },
    { key: "dow", label: "Jour de la semaine", min: 0, max: 7, names: DAY_NAMES, offset: 0 },
];

function parseValue(raw, field) {
    const lower = raw.toLowerCase();
    if (field.names && field.names.includes(lower)) {
        return field.names.indexOf(lower) + field.offset;
    }
    if (!/^\d+$/.test(raw)) throw new Error(`${field.label} : valeur « ${raw} » invalide.`);
    const value = Number(raw);
    if (value < field.min || value > field.max) {
        throw new Error(`${field.label} : ${value} hors limites (${field.min}-${field.max}).`);
    }
    return value;
}

/** Une partie d'un champ (entre virgules) : *, a, a-b, avec un pas optionnel /n. */
function parsePart(raw, field) {
    const [range, stepRaw, extra] = raw.split("/");
    if (extra !== undefined || range === "") throw new Error(`${field.label} : « ${raw} » invalide.`);
    let step = 1;
    if (stepRaw !== undefined) {
        if (!/^\d+$/.test(stepRaw) || Number(stepRaw) === 0) throw new Error(`${field.label} : pas « ${stepRaw} » invalide.`);
        step = Number(stepRaw);
    }

    let from, to;
    if (range === "*") {
        [from, to] = [field.min, field.key === "dow" ? 6 : field.max];
    } else if (range.includes("-")) {
        const [a, b] = range.split("-");
        [from, to] = [parseValue(a, field), parseValue(b, field)];
        if (from > to) throw new Error(`${field.label} : intervalle « ${range} » inversé.`);
    } else {
        from = parseValue(range, field);
        // « 5/15 » = de 5 jusqu'au max, tous les 15
        to = stepRaw !== undefined ? field.max : from;
    }

    const values = [];
    for (let v = from; v <= to; v += step) values.push(field.key === "dow" && v === 7 ? 0 : v);
    return { raw, range, from, to, step, values };
}

function parseField(raw, field) {
    const parts = raw.split(",").map((part) => parsePart(part, field));
    return {
        raw,
        any: raw === "*",
        parts,
        values: new Set(parts.flatMap((p) => p.values)),
    };
}

/** Analyse une expression ; lève une Error avec un message lisible si elle est invalide. */
export function parseCron(expression) {
    const trimmed = expression.trim().replace(/\s+/g, " ");
    if (trimmed.toLowerCase() === "@reboot") return { reboot: true, fields: null };

    const expanded = MACROS[trimmed.toLowerCase()] ?? trimmed;
    const raws = expanded.split(" ");
    if (raws.length !== 5) {
        throw new Error(`Une expression cron contient 5 champs (ici : ${raws.length}).`);
    }
    const fields = {};
    FIELDS.forEach((field, i) => (fields[field.key] = parseField(raws[i], field)));
    return { reboot: false, expanded, fields };
}

// ---- Description ----

const pad = (n) => String(n).padStart(2, "0");

function joinList(items) {
    return items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} et ${items.at(-1)}`;
}

const isFixed = (field) => field.parts.every((p) => p.range !== "*" && p.from === p.to);
const sorted = (field) => [...field.values].sort((a, b) => a - b);
const dayOfMonth = (v) => (v === 1 ? "1er" : String(v));

// Valeurs fixes uniquement (« 0,15,30 », « 1 », « mon,thu »)
const FIXED = {
    minute: (vs) => (vs.length === 1 ? `la minute ${vs[0]}` : `les minutes ${joinList(vs.map(String))}`),
    hour: (vs) => `à ${joinList(vs.map((v) => `${v} h`))}`,
    dom: (vs) => `${vs.length === 1 ? "le" : "les"} ${joinList(vs.map(dayOfMonth))} du mois`,
    month: (vs) => `en ${joinList(vs.map((v) => MONTHS[v - 1]))}`,
    dow: (vs) => joinList(vs.map((v) => `le ${DAYS[v]}`)),
};

// Parties avec intervalle et/ou pas (« */15 », « 9-17 », « 1-5 », « 0-30/10 »)
const RANGES = {
    minute: { unit: "minutes", feminine: true, between: (a, b) => `de la minute ${a} à ${b}`, value: String },
    hour: { unit: "heures", feminine: true, between: (a, b) => `de ${a} h à ${b} h`, value: (v) => `à ${v} h` },
    dom: { unit: "jours", between: (a, b) => `du ${dayOfMonth(a)} au ${b} du mois`, value: (v) => `le ${dayOfMonth(v)} du mois` },
    month: { unit: "mois", between: (a, b) => `de ${MONTHS[a - 1]} à ${MONTHS[b - 1]}`, value: (v) => `en ${MONTHS[v - 1]}` },
    dow: { unit: "jours", between: (a, b) => `du ${DAYS[a % 7]} au ${DAYS[b % 7]}`, value: (v) => `le ${DAYS[v % 7]}` },
};

function describePart(part, key) {
    const r = RANGES[key];
    if (part.range !== "*" && part.from === part.to) return r.value(part.from);
    const every = part.step === 1 ? "" : (r.feminine ? `toutes les ${part.step} ${r.unit}` : `tous les ${part.step} ${r.unit}`);
    if (part.range === "*") return every || (key === "minute" ? "chaque minute" : r.feminine ? `toutes les ${r.unit}` : `tous les ${r.unit}`);
    const between = r.between(part.from, part.to);
    return every ? `${every} ${between}` : between;
}

function describeField(field, key) {
    if (isFixed(field)) return FIXED[key](sorted(field));
    return joinList(field.parts.map((p) => describePart(p, key)));
}

function describeTime({ minute, hour }) {
    // Heures et minutes fixes : liste d'horaires (« à 08:00 et 18:30 »)
    if (isFixed(minute) && isFixed(hour) && minute.values.size * hour.values.size <= 6) {
        const times = sorted(hour).flatMap((h) => sorted(minute).map((m) => `${pad(h)}:${pad(m)}`));
        return `à ${joinList(times)}`;
    }
    const minuteText = minute.any ? "chaque minute" : describeField(minute, "minute");
    if (hour.any) return isFixed(minute) ? `à ${minuteText} de chaque heure` : minuteText;
    return `${isFixed(minute) ? "à " : ""}${minuteText}, ${describeField(hour, "hour")}`;
}

/** Description en français d'une expression analysée. */
export function describeCron(parsed) {
    if (parsed.reboot) return "Au démarrage de la machine.";
    const { dom, month, dow } = parsed.fields;
    const pieces = [describeTime(parsed.fields)];

    const domText = dom.any ? null : describeField(dom, "dom");
    const dowText = dow.any ? null : describeField(dow, "dow");
    if (domText && dowText) pieces.push(`${domText} ou ${dowText}`);
    else if (domText || dowText) pieces.push(domText || dowText);
    if (!month.any) pieces.push(describeField(month, "month"));

    const text = pieces.join(", ");
    return text.charAt(0).toUpperCase() + text.slice(1) + ".";
}

// ---- Prochaines exécutions ----

function dayMatches(fields, date) {
    const domOk = fields.dom.values.has(date.getDate());
    const dowOk = fields.dow.values.has(date.getDay());
    // Règle cron : si jour du mois ET jour de semaine sont restreints, l'un OU l'autre suffit.
    if (!fields.dom.any && !fields.dow.any) return domOk || dowOk;
    return domOk && dowOk;
}

/** Les `count` prochaines dates d'exécution après `from`. */
export function nextRuns(parsed, count = 5, from = new Date()) {
    if (parsed.reboot) return [];
    const { fields } = parsed;
    const date = new Date(from);
    date.setSeconds(0, 0);
    date.setMinutes(date.getMinutes() + 1);

    const runs = [];
    // Avance par mois / jour / heure / minute selon le champ qui ne correspond pas ; borne de sécurité.
    for (let guard = 0; runs.length < count && guard < 200000; guard++) {
        if (!fields.month.values.has(date.getMonth() + 1)) {
            date.setMonth(date.getMonth() + 1, 1);
            date.setHours(0, 0, 0, 0);
        } else if (!dayMatches(fields, date)) {
            date.setDate(date.getDate() + 1);
            date.setHours(0, 0, 0, 0);
        } else if (!fields.hour.values.has(date.getHours())) {
            date.setHours(date.getHours() + 1, 0, 0, 0);
        } else if (!fields.minute.values.has(date.getMinutes())) {
            date.setMinutes(date.getMinutes() + 1, 0, 0);
        } else {
            runs.push(new Date(date));
            date.setMinutes(date.getMinutes() + 1, 0, 0);
        }
    }
    return runs;
}
