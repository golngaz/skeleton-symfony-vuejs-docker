<template>
    <section>
        <h1 class="title is-4">Décodeur JWT</h1>

        <div class="field">
            <div class="is-flex is-justify-content-space-between is-align-items-center mb-2">
                <label class="label mb-0">Token</label>
                <button class="button is-small" @click="token = SAMPLE">Exemple</button>
            </div>
            <textarea
                v-model="token"
                :class="['textarea', 'is-family-monospace', 'token', { 'is-danger': error }]"
                rows="4"
                spellcheck="false"
                placeholder="eyJhbGciOi… (le préfixe « Bearer » est accepté)"
            ></textarea>
            <p v-if="error" class="help is-danger">{{ error }}</p>
        </div>

        <template v-if="decoded">
            <div class="tags mb-4">
                <span :class="['tag', 'is-medium', status.class]">{{ status.label }}</span>
                <span class="tag is-medium is-light">alg : {{ decoded.header.alg ?? "?" }}</span>
                <span v-if="signature" :class="['tag', 'is-medium', signature.class]">{{ signature.label }}</span>
            </div>

            <div class="columns">
                <div class="column">
                    <label class="label">Header</label>
                    <pre class="json">{{ pretty(decoded.header) }}</pre>
                </div>
                <div class="column">
                    <label class="label">Payload</label>
                    <pre class="json">{{ pretty(decoded.payload) }}</pre>
                </div>
            </div>

            <div v-if="dates.length" class="box">
                <label class="label">Dates</label>
                <table class="table is-fullwidth is-narrow">
                    <tbody>
                        <tr v-for="d in dates" :key="d.claim">
                            <th><code>{{ d.claim }}</code></th>
                            <td>{{ d.label }}</td>
                            <td>{{ d.date }}</td>
                            <td class="has-text-grey">{{ d.relative }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <div class="box">
                <label class="label">Vérifier la signature</label>
                <template v-if="canVerify(decoded.header.alg)">
                    <input
                        v-model="secret"
                        class="input is-family-monospace"
                        type="text"
                        spellcheck="false"
                        placeholder="Secret HMAC"
                    />
                    <p class="help">La vérification se fait dans le navigateur, le secret n'est envoyé nulle part.</p>
                </template>
                <p v-else class="has-text-grey">
                    Seuls les algorithmes HS256, HS384 et HS512 (secret partagé) sont vérifiables ici.
                </p>
            </div>
        </template>
    </section>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { canVerify, decodeJwt, tokenStatus, verifyHmac } from "../utils/jwt.js";

// Signé en HS256 avec le secret « secret »
const SAMPLE =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkphbmUgRG9lIiwicm9sZXMiOlsiUk9MRV9VU0VSIl0sImlhdCI6MTc2NTcwMDAwMCwiZXhwIjo0MTAyNDQ0ODAwfQ.meQT7EyvoAAU-7vGq3kJECP2dNQp_cOlfPNL_vpAlo4";

const DATE_CLAIMS = { iat: "Émis le", nbf: "Valide à partir du", exp: "Expire le" };

const token = ref("");
const secret = ref("");
const signatureValid = ref(null);
const now = ref(Date.now());

const timer = setInterval(() => (now.value = Date.now()), 1000);
onBeforeUnmount(() => clearInterval(timer));

const parsed = computed(() => {
    if (!token.value.trim()) return { decoded: null, error: "" };
    try {
        return { decoded: decodeJwt(token.value), error: "" };
    } catch (e) {
        return { decoded: null, error: e.message };
    }
});
const decoded = computed(() => parsed.value.decoded);
const error = computed(() => parsed.value.error);

const status = computed(() => {
    const state = tokenStatus(decoded.value.payload, now.value / 1000);
    return {
        expired: { label: "Expiré", class: "is-danger" },
        "not-yet": { label: "Pas encore valide", class: "is-warning" },
        valid: { label: "exp" in decoded.value.payload ? "Non expiré" : "Sans expiration", class: "is-success" },
    }[state];
});

const signature = computed(() => {
    if (signatureValid.value === null) return null;
    return signatureValid.value
        ? { label: "Signature valide", class: "is-success" }
        : { label: "Signature invalide", class: "is-danger" };
});

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "medium" });
const relativeFormat = new Intl.RelativeTimeFormat("fr", { numeric: "auto" });

function relative(seconds) {
    const diff = seconds - now.value / 1000;
    const units = [["year", 31536000], ["month", 2592000], ["day", 86400], ["hour", 3600], ["minute", 60], ["second", 1]];
    const [unit, size] = units.find(([, s]) => Math.abs(diff) >= s) ?? units.at(-1);
    return relativeFormat.format(Math.round(diff / size), unit);
}

const dates = computed(() =>
    Object.entries(DATE_CLAIMS)
        .filter(([claim]) => typeof decoded.value.payload[claim] === "number")
        .map(([claim, label]) => {
            const seconds = decoded.value.payload[claim];
            return { claim, label, date: dateFormat.format(new Date(seconds * 1000)), relative: relative(seconds) };
        })
);

const pretty = (value) => JSON.stringify(value, null, 2);

// Vérification asynchrone ; le compteur ignore les résultats d'une saisie précédente.
let verification = 0;
watch([decoded, secret], async () => {
    const id = ++verification;
    signatureValid.value = null;
    if (!decoded.value || !secret.value || !canVerify(decoded.value.header.alg)) return;
    const valid = await verifyHmac(decoded.value, secret.value);
    if (id === verification) signatureValid.value = valid;
});
</script>

<style scoped>
.token {
    word-break: break-all;
}

.json {
    white-space: pre-wrap;
    word-break: break-word;
    min-height: 100%;
}
</style>
