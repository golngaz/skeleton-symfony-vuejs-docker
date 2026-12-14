<template>
    <section>
        <h1 class="title is-4">Base64</h1>

        <div class="field">
            <label class="checkbox">
                <input v-model="urlSafe" type="checkbox" />
                URL-safe (<code>-</code> et <code>_</code>, sans <code>=</code>)
            </label>
        </div>

        <div class="columns">
            <div class="column">
                <div class="is-flex is-justify-content-space-between is-align-items-center mb-2">
                    <label class="label mb-0">Texte</label>
                    <button class="button is-small" :disabled="!text" @click="copy(text, 'text')">
                        {{ copied === 'text' ? 'Copié ✓' : 'Copier' }}
                    </button>
                </div>
                <textarea
                    :value="text"
                    class="textarea is-family-monospace"
                    rows="14"
                    spellcheck="false"
                    placeholder="Texte à encoder…"
                    @input="onTextInput($event.target.value)"
                ></textarea>
                <p class="help">{{ byteLength }} octet(s) en UTF-8</p>
            </div>

            <div class="column">
                <div class="is-flex is-justify-content-space-between is-align-items-center mb-2">
                    <label class="label mb-0">Base64</label>
                    <button class="button is-small" :disabled="!encoded" @click="copy(encoded, 'encoded')">
                        {{ copied === 'encoded' ? 'Copié ✓' : 'Copier' }}
                    </button>
                </div>
                <textarea
                    :value="encoded"
                    :class="['textarea', 'is-family-monospace', { 'is-danger': error }]"
                    rows="14"
                    spellcheck="false"
                    placeholder="Base64 à décoder…"
                    @input="onEncodedInput($event.target.value)"
                ></textarea>
                <p v-if="error" class="help is-danger">{{ error }}</p>
                <p v-else class="help">{{ encoded.length }} caractère(s)</p>
            </div>
        </div>
    </section>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { base64ToBytes, bytesToBase64, bytesToBase64Url, utf8Decode, utf8Encode } from "../utils/encoding.js";

const text = ref("");
const encoded = ref("");
const urlSafe = ref(false);
const error = ref("");
const copied = ref("");

const byteLength = computed(() => utf8Encode(text.value).length);

function encode(value) {
    const bytes = utf8Encode(value);
    return urlSafe.value ? bytesToBase64Url(bytes) : bytesToBase64(bytes);
}

function decode(value) {
    const bytes = base64ToBytes(value);
    try {
        return utf8Decode(bytes);
    } catch {
        throw new Error("Le contenu décodé n'est pas du texte UTF-8 (données binaires ?).");
    }
}

function onTextInput(value) {
    text.value = value;
    encoded.value = encode(value);
    error.value = "";
}

function onEncodedInput(value) {
    encoded.value = value;
    try {
        text.value = decode(value);
        error.value = "";
    } catch (e) {
        error.value = e.message;
    }
}

// Changer de variante ré-encode le texte courant.
watch(urlSafe, () => {
    if (!error.value) encoded.value = encode(text.value);
});

let copiedTimer = null;
async function copy(value, key) {
    await navigator.clipboard.writeText(value);
    copied.value = key;
    clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => (copied.value = ""), 1500);
}
</script>
