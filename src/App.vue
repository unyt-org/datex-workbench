<script setup lang="ts">
import SideBar from '@/components/SideBar.vue';
import { Toaster } from '@/components/ui/sonner';
import { RouterLink } from 'vue-router';
import { RouterView } from 'vue-router';
import { Datex } from './lib/runtime';
import { InfoIcon, TriangleAlert } from '@lucide/vue';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useWindowControlsOverlayCssVariables } from '@/utils/windowControlsOverlay';
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Menu } from '@lucide/vue';
import { useEventListener } from '@vueuse/core';
import { ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { sidebarItems as initialSidebarItems } from '@/lib/sidebar-items';

useWindowControlsOverlayCssVariables();

const { t } = useI18n();
const route = useRoute();
const mobileMenuOpen = ref(false);
const sidebarItems = ref([...initialSidebarItems]);
watch(() => route.fullPath, () => { mobileMenuOpen.value = false; });
useEventListener(window, 'resize', () => {
    if (window.matchMedia('(min-width: 768px)').matches) mobileMenuOpen.value = false;
});

const localPatch = localStorage.getItem('localDatexModuleUrl');

let localPatchHost: string | null;
try {
    localPatchHost = localPatch ? new URL(localPatch).host : null;
} catch {
    localPatchHost = localPatch;
}

const localDatexModuleUrlFailed = localStorage.getItem('localDatexModuleUrlFailed') === 'true';
const version = Datex.js_version;
</script>

<template>
    <TooltipProvider :delay-duration="150" disable-hoverable-content>
        <div class="flex h-screen flex-col">
            <div class="flex grow overflow-hidden">
                <!-- SideBar -->
                <SideBar v-model:items="sidebarItems" class="hidden md:flex" />
                <Sheet v-model:open="mobileMenuOpen">
                    <SheetTrigger as-child>
                        <button
                            type="button"
                            :aria-label="t('nav.menu')"
                            class="fixed bottom-2 left-2 z-40 inline-flex size-10 items-center justify-center rounded-md border bg-background shadow-md md:hidden"
                        >
                            <Menu class="size-5" />
                        </button>
                    </SheetTrigger>
                    <SheetContent side="left" class="w-64 max-w-[85vw] gap-0">
                        <SheetTitle class="sr-only">{{ t('nav.menu') }}</SheetTitle>
                        <SheetDescription class="sr-only">{{ t('nav.menuDescription') }}</SheetDescription>
                        <SideBar v-model:items="sidebarItems" mobile @navigate="mobileMenuOpen = false" />
                    </SheetContent>
                </Sheet>
                <!-- z must be 50+, bc 50 is the highest z index on website-->

                <main class="main relative flex-1 flex flex-col overflow-x-hidden">
                    <!-- Header -->
                    <!-- <HeaderProvider class="z-10 flex-none" /> -->

                    <!-- Main content area -->
                    <Suspense>
                        <RouterView />
                    </Suspense>
                </main>
            </div>
            <Toaster :position="'top-center'" />

            <div v-if="!localDatexModuleUrlFailed && localPatchHost">
                <RouterLink
                    :to="{ name: 'preferences' }"
                    class="group absolute bottom-3 right-3 min-h-8 bg-blue-400/80 px-2 py-1 rounded-lg text-sm z-5 gap-1 flex items-center"
                >
                    <InfoIcon class="inline-block size-4" />
                    <span class="hidden group-hover:inline"
                        >Using <b>datex-web {{ version }}</b> from {{ localPatchHost }}</span
                    >
                </RouterLink>
            </div>

            <div v-if="localDatexModuleUrlFailed">
                <RouterLink
                    :to="{ name: 'preferences' }"
                    class="absolute bottom-3 right-3 min-h-8 gap-1 bg-rose-400/80 px-2 py-1 rounded-lg text-sm z-50 flex items-center"
                >
                    <TriangleAlert class="inline-block size-4" />
                    <span
                        >Failed to load <b>datex-web {{ version }}</b> from
                        {{ localPatchHost }}</span
                    >
                </RouterLink>
                <div
                    class="w-screen h-screen border-2 border-rose-400 absolute left-0 top-0 pointer-events-none"
                ></div>
            </div>
        </div>
    </TooltipProvider>
</template>
