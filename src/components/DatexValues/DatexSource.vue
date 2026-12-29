<template>
    <pre class="[&>pre]:bg-transparent!" v-html="highlightDatexText(currentValue)"></pre>
</template>

<script setup lang="ts">
import { useShikiHighlighter } from '@/composable/useShikiHighlighter';
import { formatValue } from '@/lib/format-utils';
import { useColorMode } from '@vueuse/core';
import { computed } from 'vue';

const mode = useColorMode();
const theme = computed(() => (mode.value === 'dark' ? 'DATEX Dark' : 'DATEX Light'));

const props = defineProps<{
    value?: unknown;
    valueString?: string;
}>();

if (!props.valueString && props.value == null) {
    throw new Error('Either value or valueString must be provided');
}

const currentValue = computed(() => props.valueString ?? formatValue(props.value));
const highlighter = await useShikiHighlighter();

function highlightDatexText(content: string | null) {
    if (content == null) return '';
    return highlighter.codeToHtml(content, { lang: 'datex', theme: theme.value, tabindex: false });
}
</script>
