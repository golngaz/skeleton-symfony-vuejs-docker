<template>
    <aside class="menu">
        <p class="menu-label">Outils</p>
        <ul class="menu-list">
            <li><a :class="classFor('sandbox')" @click="page = 'sandbox'">Sandbox</a></li>
            <li><a :class="classFor('base64')" @click="page = 'base64'">Base64</a></li>
            <li><a :class="classFor('json')" @click="page = 'json'">JSON</a></li>
            <li><a :class="classFor('jwt')" @click="page = 'jwt'">JWT</a></li>
            <li><a :class="classFor('hash')" @click="page = 'hash'">Hash</a></li>
            <li><a :class="classFor('cron')" @click="page = 'cron'">Crontab</a></li>
        </ul>
        <p class="menu-label">Autres</p>
        <ul class="menu-list">
            <li><a :class="classFor('cheat-sheet')" @click="page = 'cheat-sheet'">Cheat Sheet bulma</a></li>
        </ul>
    </aside>
</template>

<script setup>
const page = defineModel('page');

function classFor(pageMenu) {
    return pageMenu === page.value ? 'is-active' : '';
}
</script>
