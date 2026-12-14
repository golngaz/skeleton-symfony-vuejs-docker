<template>
    <section>
        <h1 class="title is-4">Hash</h1>

        <div v-if="!subtleAvailable" class="notification is-warning">
            Web Crypto n'est disponible qu'en contexte sécurisé (HTTPS ou localhost) : seul MD5 est calculé.
        </div>

        <div class="tabs is-boxed mb-0">
            <ul>
                <li :class="{ 'is-active': mode === 'text' }"><a @click="mode = 'text'">Texte</a></li>
                <li :class="{ 'is-active': mode === 'file' }"><a @click="mode = 'file'">Fichier</a></li>
            </ul>
        </div>

        <div class="box input-box">
            <textarea
                v-if="mode === 'text'"
                v-model="text"
                class="textarea is-family-monospace"
                rows="6"
                spellcheck="false"
                placeholder="Texte à hacher (encodé en UTF-8)…"
            ></textarea>

            <div v-else :class="['file-drop', { 'is-dragging': dragging }]"
                 @dragover.prevent="dragging = true"
                 @dragleave="dragging = false"
                 @drop.prevent="onDrop">
                <div class="file is-centered is-boxed">
                    <label class="file-label">
                        <input class="file-input" type="file" @change="onFileChange" />
                        <span class="file-cta">
                            <span class="file-label">Choisir ou déposer un fichier…</span>
                        </span>
                    </label>
                </div>
                <p v-if="file" class="has-text-centered mt-2">
                    <strong>{{ file.name }}</strong> — {{ formatSize(file.size) }}
                </p>
            </div>
        </div>

        <div class="columns">
            <div class="column">
                <label class="checkbox">
                    <input v-model="useHmac" type="checkbox" />
                    HMAC
                </label>
                <input
                    v-if="useHmac"
                    v-model="hmacKey"
                    class="input is-family-monospace mt-2"
                    type="text"
                    spellcheck="false"
                    placeholder="Clé HMAC"
                />
            </div>
            <div class="column">
                <div class="field has-addons">
                    <p class="control">
                        <button :class="['button', { 'is-primary is-selected': format === 'hex' }]" @click="format = 'hex'">Hex</button>
                    </p>
                    <p class="control">
                        <button :class="['button', { 'is-primary is-selected': format === 'base64' }]" @click="format = 'base64'">Base64</button>
                    </p>
                </div>
            </div>
            <div class="column is-5">
                <input
                    v-model="expected"
                    class="input is-family-monospace"
                    type="text"
                    spellcheck="false"
                    placeholder="Hash attendu, pour comparer (optionnel)"
                />
                <p v-if="expected.trim()" :class="['help', match ? 'is-success' : 'is-danger']">
                    {{ match ? `Correspond à ${match}` : "Ne correspond à aucun hash" }}
                </p>
            </div>
        </div>

        <table class="table is-fullwidth">
            <tbody>
                <tr v-for="algo in ALGORITHMS" :key="algo.name" :class="{ 'is-selected': match === algo.name }">
                    <th class="algo">{{ useHmac ? `HMAC-${algo.name}` : algo.name }}</th>
                    <td class="is-family-monospace digest">
                        <span v-if="results[algo.name]">{{ results[algo.name] }}</span>
                        <span v-else class="has-text-grey">{{ unavailable(algo) }}</span>
                    </td>
                    <td class="copy">
                        <button v-if="results[algo.name]" class="button is-small" @click="copy(algo.name)">
                            {{ copied === algo.name ? "Copié ✓" : "Copier" }}
                        </button>
                    </td>
                </tr>
            </tbody>
        </table>
        <p v-if="error" class="help is-danger">{{ error }}</p>
    </section>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { md5 } from "../utils/md5.js";
import { bytesToBase64, bytesToHex, utf8Encode } from "../utils/encoding.js";

const ALGORITHMS = [
    { name: "MD5", subtle: null },
    { name: "SHA-1", subtle: "SHA-1" },
    { name: "SHA-256", subtle: "SHA-256" },
    { name: "SHA-384", subtle: "SHA-384" },
    { name: "SHA-512", subtle: "SHA-512" },
];

const subtleAvailable = Boolean(globalThis.crypto?.subtle);

const mode = ref("text");
const text = ref("");
const file = ref(null);
const dragging = ref(false);
const useHmac = ref(false);
const hmacKey = ref("");
const format = ref("hex");
const expected = ref("");
const digests = ref({}); // ArrayBuffer par algorithme
const error = ref("");
const copied = ref("");

const results = computed(() => {
    const encode = format.value === "hex" ? bytesToHex : bytesToBase64;
    return Object.fromEntries(Object.entries(digests.value).map(([name, buffer]) => [name, encode(buffer)]));
});

// Compare en ignorant la casse (hex) et les espaces ; cherche dans les deux formats.
const match = computed(() => {
    const target = expected.value.trim().replace(/\s+/g, "");
    if (!target) return null;
    const found = Object.entries(digests.value).find(([, buffer]) =>
        bytesToHex(buffer) === target.toLowerCase() || bytesToBase64(buffer) === target
    );
    return found ? found[0] : null;
});

function unavailable(algo) {
    if (algo.name === "MD5" && useHmac.value) return "HMAC-MD5 non pris en charge";
    if (algo.subtle && !subtleAvailable) return "Indisponible (contexte non sécurisé)";
    return "—";
}

async function inputBytes() {
    if (mode.value === "file") return file.value ? new Uint8Array(await file.value.arrayBuffer()) : null;
    return utf8Encode(text.value);
}

async function digest(algo, bytes) {
    if (useHmac.value) {
        if (!algo.subtle || !subtleAvailable) return null;
        const key = await crypto.subtle.importKey("raw", utf8Encode(hmacKey.value), { name: "HMAC", hash: algo.subtle }, false, ["sign"]);
        return crypto.subtle.sign("HMAC", key, bytes);
    }
    if (!algo.subtle) return md5(bytes);
    return subtleAvailable ? crypto.subtle.digest(algo.subtle, bytes) : null;
}

// Recalcule à chaque changement ; le compteur ignore les calculs devenus obsolètes.
let run = 0;
watch([mode, text, file, useHmac, hmacKey], async () => {
    const id = ++run;
    error.value = "";
    try {
        const bytes = await inputBytes();
        if (!bytes) {
            digests.value = {};
            return;
        }
        const entries = await Promise.all(ALGORITHMS.map(async (algo) => [algo.name, await digest(algo, bytes)]));
        if (id === run) digests.value = Object.fromEntries(entries.filter(([, buffer]) => buffer));
    } catch (e) {
        if (id === run) error.value = `Erreur de calcul : ${e.message}`;
    }
}, { immediate: true });

function onFileChange(event) {
    file.value = event.target.files[0] ?? null;
}

function onDrop(event) {
    dragging.value = false;
    file.value = event.dataTransfer.files[0] ?? null;
}

function formatSize(bytes) {
    const units = ["o", "Ko", "Mo", "Go"];
    let i = 0;
    let size = bytes;
    while (size >= 1024 && i < units.length - 1) {
        size /= 1024;
        i++;
    }
    return `${size.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} ${units[i]}`;
}

let copiedTimer = null;
async function copy(name) {
    await navigator.clipboard.writeText(results.value[name]);
    copied.value = name;
    clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => (copied.value = ""), 1500);
}
</script>

<style scoped>
.input-box {
    border-top-left-radius: 0;
}

.file-drop {
    border: 2px dashed #dbdbdb;
    border-radius: 6px;
    padding: 2rem;
}

.file-drop.is-dragging {
    border-color: #485fc7;
    background: #f5f7ff;
}

.algo {
    width: 9rem;
    white-space: nowrap;
}

.digest {
    word-break: break-all;
}

.copy {
    width: 6rem;
    text-align: right;
}
</style>
