<script setup lang="ts">
import { getAllPointers } from '@/lib/memory';
import DatexValue from '../DatexValues/DatexValue.vue';
import StandaloneWindowHeader from '../Endpoints/StandaloneWindowHeader.vue';
import { useWindowControlsOverlay } from '@/utils/windowControlsOverlay.ts';
import EndpointSearch from '../Endpoints/EndpointSearch.vue';
import { computed } from 'vue';
const pointers = getAllPointers();

const sharedValues = computed(() => Array.from(pointers, ([address, pointer]) => {
    const value = pointer.value.deref();
    return value ? { address, value: value.withOwnership(pointer.maxOwnership) } : null;
}).filter(value => value !== null));

const controlsOverlayEnabled = useWindowControlsOverlay();
</script>

<template>
    <StandaloneWindowHeader :title="'Memory Inspector'" />

    <div class="bg-background text-foreground flex h-full flex-col gap-3 page-padding overflow-hidden">
        <div v-if="!controlsOverlayEnabled" class="flex items-center gap-2 justify-between">
            <h1 class="text-xl font-medium text-neutral-900 dark:text-neutral-100">
                Memory Inspector
            </h1>

            <div>
                <EndpointSearch />
            </div>
        </div>
        <div class="overflow-y-auto mt-3 flex flex-col gap-3">
            <DatexValue v-for="{ address, value } in sharedValues" :key="address" :value="value" />
        </div>
    </div>
</template>
