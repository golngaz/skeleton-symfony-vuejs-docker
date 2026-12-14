<template>
    <div class="columns is-fullheight p-4">
        <!-- Menu -->
        <div class="column is-2">
            <Menu v-model:page="page" />
        </div>

        <!-- Contenu -->
        <div class="column content-area">
            <Sandbox v-if="page === 'sandbox'" />
            <Base64 v-if="page === 'base64'" />
            <Json v-if="page === 'json'" />
            <Jwt v-if="page === 'jwt'" />
            <Hash v-if="page === 'hash'" />
            <Cron v-if="page === 'cron'" />
            <CheatSheetBulma v-if="page === 'cheat-sheet'" />
        </div>
    </div>
</template>

<script setup>
import { onBeforeUnmount, ref, watch } from "vue";
import Menu from "./Menu.vue";
import Sandbox from "./Sandbox.vue";
import Base64 from "./Base64.vue";
import Json from "./Json.vue";
import Jwt from "./Jwt.vue";
import Hash from "./Hash.vue";
import Cron from "./Cron.vue";
import CheatSheetBulma from "./CheatSheetBulma.vue";

// La page courante est reflétée dans l'URL (#base64, #jwt…) : favoris et bouton retour.
const PAGES = ["sandbox", "base64", "json", "jwt", "hash", "cron", "cheat-sheet"];
const pageFromHash = () => {
    const hash = location.hash.slice(1);
    return PAGES.includes(hash) ? hash : "sandbox";
};

const page = ref(pageFromHash());
watch(page, (value) => {
    if (location.hash.slice(1) !== value) location.hash = value;
});

const onHashChange = () => (page.value = pageFromHash());
window.addEventListener("hashchange", onHashChange);
onBeforeUnmount(() => window.removeEventListener("hashchange", onHashChange));
</script>
