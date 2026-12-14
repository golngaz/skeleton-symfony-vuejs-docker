<template>
    <section>
        <h1 class="title is-4">Crontab</h1>

        <div class="field">
            <input
                v-model="expression"
                :class="['input', 'is-medium', 'is-family-monospace', { 'is-danger': error }]"
                type="text"
                spellcheck="false"
                placeholder="*/15 9-17 * * 1-5"
            />
            <p v-if="error" class="help is-danger">{{ error }}</p>
        </div>

        <div class="buttons are-small mb-5">
            <button v-for="example in EXAMPLES" :key="example" class="button is-family-monospace" @click="expression = example">
                {{ example }}
            </button>
        </div>

        <template v-if="parsed">
            <div class="notification is-info is-light is-size-5">{{ description }}</div>

            <div class="columns">
                <div v-if="parsed.fields" class="column">
                    <label class="label">Champs</label>
                    <table class="table is-fullwidth is-narrow">
                        <tbody>
                            <tr v-for="field in FIELDS" :key="field.key">
                                <th>{{ field.label }}</th>
                                <td class="is-family-monospace">{{ parsed.fields[field.key].raw }}</td>
                                <td class="has-text-grey">{{ field.min }}-{{ field.max }}{{ field.key === 'dow' ? ' (0 et 7 = dimanche)' : '' }}</td>
                            </tr>
                        </tbody>
                    </table>
                    <p v-if="parsed.expanded !== expression.trim().replace(/\s+/g, ' ')" class="help">
                        Équivaut à <code>{{ parsed.expanded }}</code>
                    </p>
                </div>

                <div class="column">
                    <label class="label">Prochaines exécutions</label>
                    <ol v-if="runs.length" class="ml-5">
                        <li v-for="run in runs" :key="run.getTime()">
                            {{ dateFormat.format(run) }}
                            <span class="has-text-grey">· {{ relative(run) }}</span>
                        </li>
                    </ol>
                    <p v-else class="has-text-grey">
                        {{ parsed.reboot ? "Uniquement au démarrage." : "Aucune exécution trouvée (date impossible ?)." }}
                    </p>
                    <p class="help">Heure locale du navigateur ({{ timeZone }}).</p>
                </div>
            </div>
        </template>

        <details class="mt-4">
            <summary class="has-text-weight-semibold">Syntaxe</summary>
            <div class="content mt-2">
                <pre class="is-family-monospace">┌──────── minute (0-59)
│ ┌────── heure (0-23)
│ │ ┌──── jour du mois (1-31)
│ │ │ ┌── mois (1-12 ou jan-dec)
│ │ │ │ ┌ jour de la semaine (0-7 ou sun-sat, 0 et 7 = dimanche)
* * * * *</pre>
                <ul>
                    <li><code>*</code> toutes les valeurs, <code>1,15</code> liste, <code>9-17</code> intervalle, <code>*/15</code> pas</li>
                    <li>Raccourcis : <code>@hourly</code>, <code>@daily</code>, <code>@weekly</code>, <code>@monthly</code>, <code>@yearly</code>, <code>@reboot</code></li>
                    <li>Si le jour du mois et le jour de la semaine sont tous deux restreints, l'un <em>ou</em> l'autre suffit.</li>
                </ul>
            </div>
        </details>
    </section>
</template>

<script setup>
import { computed, onBeforeUnmount, ref } from "vue";
import { FIELDS, describeCron, nextRuns, parseCron } from "../utils/cron.js";

const EXAMPLES = ["*/5 * * * *", "0 * * * *", "30 8 * * 1-5", "0 0 1 * *", "0 9-18/3 * * mon-fri", "@daily"];

const expression = ref("*/15 9-17 * * 1-5");
const now = ref(new Date());

// Rafraîchit les prochaines exécutions chaque minute.
const timer = setInterval(() => (now.value = new Date()), 60000);
onBeforeUnmount(() => clearInterval(timer));

const result = computed(() => {
    if (!expression.value.trim()) return { parsed: null, error: "" };
    try {
        return { parsed: parseCron(expression.value), error: "" };
    } catch (e) {
        return { parsed: null, error: e.message };
    }
});
const parsed = computed(() => result.value.parsed);
const error = computed(() => result.value.error);
const description = computed(() => describeCron(parsed.value));
const runs = computed(() => nextRuns(parsed.value, 8, now.value));

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const dateFormat = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
const relativeFormat = new Intl.RelativeTimeFormat("fr", { numeric: "auto" });

function relative(date) {
    const minutes = Math.round((date - now.value) / 60000);
    if (Math.abs(minutes) < 60) return relativeFormat.format(minutes, "minute");
    if (Math.abs(minutes) < 1440) return relativeFormat.format(Math.round(minutes / 60), "hour");
    return relativeFormat.format(Math.round(minutes / 1440), "day");
}
</script>
