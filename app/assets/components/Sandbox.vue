<template>
    <div class="sandbox">
        <div v-show="showEditors" class="box">
            <div class="columns">
                <div v-for="editor in editors" :key="editor.key" class="column">
                    <label class="label">{{ editor.label }}</label>
                    <textarea
                        v-model="code[editor.key]"
                        class="textarea is-family-monospace"
                        rows="10"
                        spellcheck="false"
                        @keydown.ctrl.enter.prevent="run"
                        @keydown.meta.enter.prevent="run"
                    ></textarea>
                </div>
            </div>

            <div class="field is-grouped is-align-items-center">
                <p class="control">
                    <button class="button is-primary" @click="run">Exécuter</button>
                </p>
                <p class="control">
                    <button class="button" @click="reset">Réinitialiser</button>
                </p>
                <p class="control">
                    <label class="checkbox">
                        <input v-model="live" type="checkbox" />
                        Live
                    </label>
                </p>
                <p class="control is-expanded has-text-right is-size-7 has-text-grey">
                    Ctrl+Entrée : exécuter · Échap : afficher/masquer l'éditeur
                </p>
            </div>
        </div>

        <!-- Rendu isolé : iframe sans allow-same-origin, donc ni Bulma ni accès à l'app -->
        <iframe
            ref="frame"
            class="preview"
            title="Résultat de la sandbox"
            sandbox="allow-scripts allow-modals allow-forms allow-popups"
            :srcdoc="srcdoc"
        ></iframe>

        <div v-if="logs.length" class="box console is-family-monospace mt-3">
            <div class="is-flex is-justify-content-space-between mb-2">
                <strong>Console</strong>
                <button class="delete" aria-label="Vider la console" @click="logs = []"></button>
            </div>
            <div v-for="(log, i) in logs" :key="i" :class="['log', `log-${log.level}`]">{{ log.text }}</div>
        </div>
    </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";

const STORAGE_KEY = "sandbox:code";
const DEFAULT_CODE = {
    html: "<h1>Hello depuis la sandbox 🎉</h1>",
    css: "h1 { color: red; }",
    js: "const el = document.querySelector('h1');\nel.innerHTML += ' INJECTION';\nconsole.log('JS exécuté');",
};

const editors = [
    { key: "html", label: "HTML" },
    { key: "css", label: "CSS" },
    { key: "js", label: "JS" },
];

const code = reactive({ ...DEFAULT_CODE, ...loadCode() });
const live = ref(true);
const showEditors = ref(true);
const srcdoc = ref("");
const logs = ref([]);
const frame = ref(null);

// Script injecté avant le code utilisateur : remonte console.* et les erreurs au parent.
const BRIDGE = `(() => {
    const fmt = (a) => {
        if (a instanceof Error) return a.message;
        if (typeof a === 'object' && a !== null) { try { return JSON.stringify(a); } catch (e) { return String(a); } }
        return String(a);
    };
    const send = (level, args) => parent.postMessage({ sandbox: true, level, text: args.map(fmt).join(' ') }, '*');
    ['log', 'info', 'warn', 'error'].forEach((level) => {
        const original = console[level];
        console[level] = (...args) => { send(level, args); original.apply(console, args); };
    });
    window.addEventListener('error', (e) => send('error', [e.message + (e.lineno ? ' (ligne ' + e.lineno + ')' : '')]));
    window.addEventListener('unhandledrejection', (e) => send('error', ['Promise rejetée : ' + fmt(e.reason)]));
})();`;

// Empêche le code utilisateur de fermer prématurément les balises <style>/<script>.
const escapeTag = (text, tag) => text.replace(new RegExp(`</${tag}`, "gi"), `<\\/${tag}`);

function run() {
    logs.value = [];
    srcdoc.value = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<script>${BRIDGE}<\/script>
<style>${escapeTag(code.css, "style")}</style>
</head>
<body>
${code.html}
<script>${escapeTag(code.js, "script")}<\/script>
</body>
</html>`;
}

function reset() {
    Object.assign(code, DEFAULT_CODE);
    run();
}

function loadCode() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch {
        return {};
    }
}

let debounce = null;
watch(code, () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(code));
    if (live.value) {
        clearTimeout(debounce);
        debounce = setTimeout(run, 400);
    }
});

function onMessage(event) {
    if (event.source !== frame.value?.contentWindow || !event.data?.sandbox) return;
    logs.value.push({ level: event.data.level, text: event.data.text });
}

function onKeydown(event) {
    if (event.key === "Escape") showEditors.value = !showEditors.value;
}

onMounted(() => {
    window.addEventListener("message", onMessage);
    document.addEventListener("keydown", onKeydown);
    run();
});

onBeforeUnmount(() => {
    window.removeEventListener("message", onMessage);
    document.removeEventListener("keydown", onKeydown);
    clearTimeout(debounce);
});
</script>

<style scoped>
.preview {
    display: block;
    width: 100%;
    min-height: 300px;
    height: 50vh;
    overflow: auto;
    background: #fff;
    border: 1px solid #dbdbdb;
    border-radius: 6px;
}

.console {
    max-height: 200px;
    overflow: auto;
    font-size: 0.85rem;
}

.log {
    white-space: pre-wrap;
    border-bottom: 1px solid #f0f0f0;
    padding: 2px 0;
}

.log-warn {
    color: #946c00;
}

.log-error {
    color: #cc0f35;
}
</style>
