<template>
    <section>
        <h1 class="title is-4">JSON</h1>

        <div class="field is-grouped is-grouped-multiline is-align-items-center">
            <div class="control">
                <div class="select">
                    <select v-model="indent">
                        <option value="2">2 espaces</option>
                        <option value="4">4 espaces</option>
                        <option value="tab">Tabulation</option>
                        <option value="min">Minifié</option>
                    </select>
                </div>
            </div>
            <div class="control">
                <label class="checkbox">
                    <input v-model="sortKeys" type="checkbox" />
                    Trier les clés
                </label>
            </div>
            <div class="control">
                <button class="button" :disabled="!output" @click="input = output">Remplacer l'entrée</button>
            </div>
        </div>

        <div class="columns">
            <div class="column">
                <label class="label">Entrée</label>
                <textarea
                    v-model="input"
                    :class="['textarea', 'is-family-monospace', 'code', { 'is-danger': error }]"
                    spellcheck="false"
                    placeholder='{"collez": "votre JSON ici"}'
                ></textarea>
                <div v-if="error" class="notification is-danger is-light mt-2 p-3">
                    <p>{{ error.message }}</p>
                    <pre v-if="error.context" class="error-context mt-2">{{ error.context }}</pre>
                </div>
            </div>

            <div class="column">
                <div class="is-flex is-justify-content-space-between is-align-items-center mb-2">
                    <label class="label mb-0">Résultat</label>
                    <button class="button is-small" :disabled="!output" @click="copy">
                        {{ copied ? "Copié ✓" : "Copier" }}
                    </button>
                </div>
                <textarea
                    :value="output"
                    class="textarea is-family-monospace code"
                    readonly
                    spellcheck="false"
                ></textarea>
                <p v-if="stats" class="help">{{ stats }}</p>
            </div>
        </div>
    </section>
</template>

<script setup>
import { computed, ref } from "vue";

const input = ref("");
const indent = ref("2");
const sortKeys = ref(false);
const copied = ref(false);

// Conserve le texte exact des nombres que JavaScript ne représente pas fidèlement
// (grands entiers type ID, décimales longues). Navigateurs récents uniquement.
function reviver(key, value, context) {
    if (typeof value === "number" && context?.source !== undefined && String(value) !== context.source) {
        return JSON.rawJSON(context.source);
    }
    return value;
}

function sortDeep(value) {
    if (Array.isArray(value)) return value.map(sortDeep);
    if (value && typeof value === "object" && !(JSON.isRawJSON?.(value))) {
        return Object.fromEntries(Object.keys(value).sort().map((k) => [k, sortDeep(value[k])]));
    }
    return value;
}

// Message, ligne et colonne de l'erreur (formats Chrome et Firefox), avec la ligne fautive.
function parseError(e, text) {
    let line, column;
    const lineMatch = e.message.match(/line (\d+) column (\d+)/);
    const positionMatch = e.message.match(/position (\d+)/);
    if (lineMatch) {
        [line, column] = [Number(lineMatch[1]), Number(lineMatch[2])];
    } else if (positionMatch) {
        const before = text.slice(0, Number(positionMatch[1])).split("\n");
        [line, column] = [before.length, before.at(-1).length + 1];
    }
    if (!line) return { message: e.message, context: "" };
    const reason = e.message
        .replace(/^JSON\.parse: /, "")
        .replace(/ (in JSON )?at (position \d+|line \d+ column \d+).*$/, "");

    const source = text.split("\n")[line - 1] ?? "";
    const start = Math.max(0, column - 40);
    const excerpt = source.slice(start, column + 40);
    return {
        message: `Ligne ${line}, colonne ${column} : ${reason}`,
        context: `${excerpt}\n${" ".repeat(column - 1 - start)}^`,
    };
}

const result = computed(() => {
    if (!input.value.trim()) return { output: "", error: null };
    try {
        let data = JSON.parse(input.value, reviver);
        if (sortKeys.value) data = sortDeep(data);
        const space = { 2: 2, 4: 4, tab: "\t", min: undefined }[indent.value];
        return { output: JSON.stringify(data, null, space), error: null };
    } catch (e) {
        return { output: "", error: parseError(e, input.value) };
    }
});

const output = computed(() => result.value.output);
const error = computed(() => result.value.error);

const stats = computed(() => {
    if (!output.value) return "";
    const size = (text) => new TextEncoder().encode(text).length;
    return `${size(output.value)} octets (entrée : ${size(input.value)})`;
});

let copiedTimer = null;
async function copy() {
    await navigator.clipboard.writeText(output.value);
    copied.value = true;
    clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => (copied.value = false), 1500);
}
</script>

<style scoped>
.code {
    min-height: 60vh;
    font-size: 0.85rem;
    white-space: pre;
    overflow-wrap: normal;
    overflow-x: auto;
    tab-size: 4;
}

.error-context {
    background: transparent;
    padding: 0;
    font-size: 0.85rem;
    white-space: pre;
    overflow-x: auto;
}
</style>
