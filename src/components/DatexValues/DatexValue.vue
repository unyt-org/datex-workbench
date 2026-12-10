
<script setup lang="ts">
import DatexSource from './DatexSource.vue';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { OwnedSharedContainer, ReferencedSharedContainer } from '@unyt/datex/shared-container';
import { PackageLiveIcon } from '../custom-icons/package-live.ts';
import { NewspaperIcon, PackageIcon, PlayIcon } from '@lucide/vue';
import type { LucideIcon } from '@lucide/vue';
import { computed } from 'vue';
import { formatValue } from '@/lib/format-utils.ts';
import datexDark from '@/assets/datex-dark-color-theme.json';
import datexLight from '@/assets/datex-light-color-theme.json';

const props = defineProps<{
    value: unknown,
    name?: string,
    isDebug?: boolean // TODO: get isDebug directly from the value
}>();

const datexTheme = computed(() => {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? datexDark : datexLight;
});
const datexKeywordColor = computed(() => datexTheme.value.tokenColors.find(tc => tc.name == "Keyword")?.settings.foreground);

const valueData = computed(() => {
    const valueString = formatValue(props.value);
    const { value, prefixes } = separatePrefixesFromValueString(valueString);
    const normalizedValue = removeFunctionNameFromValueString(value);
    return { value: normalizedValue, prefixes };
});

function getCollapsedValue(value: unknown): unknown {
    if (isSharedContainer(value))
        return value.value;
    return value;
}

function isFunction(value: unknown): boolean {
    value = getCollapsedValue(value);
    return typeof value === 'function' && !/^class\s/.test(Function.prototype.toString.call(value)) && !!value.name;
}

function isClass(value: unknown): value is (new (...args: unknown[]) => unknown) {
    value = getCollapsedValue(value);
    return typeof value === 'function' && /^class\s/.test(Function.prototype.toString.call(value));
}

function isClassInstance(value: unknown): boolean {
    value = getCollapsedValue(value);
    return typeof value === 'object' && value !== null && isClass(value.constructor);
}

function getClassInstanceProperties(value: unknown): [string, unknown][] {
    value = getCollapsedValue(value);
    if (!isClassInstance(value)) return [];
    const prototype = Object.getPrototypeOf(value);
    return Object.getOwnPropertyNames(prototype).filter(
        name => name !== 'constructor'
    ).map(name => [name, prototype[name]]);
}

function isSharedContainer(value: unknown): value is ReferencedSharedContainer<unknown> | OwnedSharedContainer<unknown> {
    return value instanceof ReferencedSharedContainer || value instanceof OwnedSharedContainer;
}

function handleDragStart(event: DragEvent) {
    if (!isSharedContainer(props.value) || !event.dataTransfer) return;
    event.stopPropagation();
    const card = event.currentTarget instanceof Element
        ? event.currentTarget.closest('[data-datex-value-card]')
        : null;
    if (card) {
        const bounds = card.getBoundingClientRect();
        event.dataTransfer.setDragImage(card, event.clientX - bounds.left, event.clientY - bounds.top);
    }
    const pointerId = `$${props.value.pointerAddress}`;
    if (!Reflect.set(globalThis, pointerId, props.value.value)) {
        event.preventDefault();
        return;
    }
    event.dataTransfer.effectAllowed = 'copy';
    event.dataTransfer.setData('text/plain', pointerId);
}

function getValueIcon(value: unknown): LucideIcon {
    if (isFunction(value))
        return PlayIcon;
    if (isClass(value))
        return NewspaperIcon;
    if (isSharedContainer(value))
        return PackageLiveIcon;
    return PackageIcon;
}

function getValueIconColor(value: unknown): string | undefined {
    if (isSharedContainer(value))
        return datexKeywordColor.value;
    return undefined;
}

const knownPrefixes = ['mut', 'shared', '\'mut', '\'shared'];

function separatePrefixesFromValueString(valueString: string): {value: string, prefixes: string[]} {
    let prefixes: string[] = [];
    let remainingValue = valueString;

    function remainingValueStartsWith(prefix: string): boolean {
        return remainingValue.startsWith(prefix);
    }
    while (knownPrefixes.some(remainingValueStartsWith)) {
        const prefix = knownPrefixes.find(remainingValueStartsWith)!;
        prefixes.push(prefix);
        remainingValue = remainingValue.slice(prefix.length).trimStart();
    }

    // if prefixes already contain 'mut, remove "mut"
    if (prefixes.includes('\'mut')) {
        prefixes = prefixes.filter(p => p !== 'mut');
    }

    return {
        value: remainingValue,
        prefixes
    };
}
/**
 * Removes {NAME} from "function {NAME} (..." or "procedure {NAME} (...",
 * but only if name prop is set
 */
function removeFunctionNameFromValueString(valueString: string): string {
    if (!props.name) {
        return valueString;
    }
    return valueString.replace(/^(function|procedure)\s+\S+\s*\(/, '$1 (');
}


// @ts-expect-error only temporary, use import in the future
const DATEX_DOCS = globalThis.DATEX_DOCS;

function getValueDocs(value: unknown): string|null {
  value = getCollapsedValue(value);
  if (typeof value === 'function' && DATEX_DOCS in value)
      return (value as unknown as {[DATEX_DOCS]: string})[DATEX_DOCS];
  return null;
}
</script>


<template>
  <Card class="gap-2 py-4 bg-card/50"
    :class="{ 'border-dashed': isDebug }"
    data-datex-value-card>
    <CardHeader
      class="px-4"
      :class="{ 'cursor-grab active:cursor-grabbing': isSharedContainer(value) }"
      :draggable="isSharedContainer(value)"
      @dragstart="handleDragStart">
      <CardTitle class="break-all text-sm leading-tight flex justify-between items-center gap-2">
        <span class="flex items-center gap-2">
          <component :is="getValueIcon(value)" class="inline-block size-5" :style="{ color: getValueIconColor(value) }" />
          {{ name || (isSharedContainer(value) ? `$${value.pointerAddress}` : '') }}
        </span>
        <div class="flex items-center gap-2">
            <span v-for="prefix in valueData.prefixes" :key="prefix"
                class="rounded px-1.5 py-0.5 text-xs font-medium bg-background/50"
                :style="{ color: datexKeywordColor }">
              {{ prefix }}
            </span>
        </div>
      </CardTitle>
    </CardHeader>
    <CardContent class="min-w-0 overflow-x-auto px-4">
      <div class="text-muted-foreground mb-2"
        v-if="getValueDocs(value)">
        {{ getValueDocs(value) }}
      </div>
      <div v-if="!isSharedContainer(value) && (value instanceof Map)">
        <DatexValue
          v-for="[key, value] of value" :key="key"
            :value="value"
            :name="key"
            :isDebug="isDebug"
          />
      </div>
      <template v-else>
        <DatexSource :valueString="valueData.value" class="whitespace-pre-wrap [&_pre]:whitespace-pre-wrap" />
        <template v-if="isClassInstance(value)">
          <div class="mt-2">
            <DatexValue v-for="[key, value] of getClassInstanceProperties(value)" :key="key"
              :value="value"
              :name="key"
              :isDebug="isDebug"
            />
          </div>
        </template>
      </template>
    </CardContent>
  </Card>
</template>
