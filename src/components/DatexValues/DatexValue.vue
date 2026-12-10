
<script setup lang="ts">
import DatexSource from './DatexSource.vue';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { OwnedSharedContainer, ReferencedSharedContainer } from '@unyt/datex/shared-container';
import { PackageLiveIcon } from '../custom-icons/package-live.ts';
import { BanIcon, ChevronLeftIcon, ChevronRightIcon, Loader2, NewspaperIcon, PackageIcon, PlayIcon } from '@lucide/vue';
import type { LucideIcon } from '@lucide/vue';
import { computed, ref, shallowRef } from 'vue';
import { formatValue } from '@/lib/format-utils.ts';
import datexDark from '@/assets/datex-dark-color-theme.json';
import datexLight from '@/assets/datex-light-color-theme.json';
import Button from '../ui/button/Button.vue';

const props = defineProps<{
    value: unknown,
    name?: string,
    compact?: boolean,
    isDebug?: boolean // TODO: get isDebug directly from the value
    methodParentInstance?: unknown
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

function isClass(value: unknown): boolean {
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
    if (isSharedContainer(value) || !!props.methodParentInstance)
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

function showValueHeader(value: unknown): boolean {
    if (props.compact && !(isFunction(value) || isSharedContainer(value) || isClass(value))) {
        return false;
    }
    return true;
}


// @ts-expect-error only temporary, use import in the future
const DATEX_DOCS = globalThis.DATEX_DOCS;

function getValueDocs(value: unknown): string|null {
  value = getCollapsedValue(value);
  if (typeof value === 'function' && DATEX_DOCS in value)
      return (value as unknown as {[DATEX_DOCS]: string})[DATEX_DOCS];
  return null;
}


const callArgs = ref<unknown[]>([]);
const callResults = shallowRef<({type: 'value', value: unknown}|{type: 'error', error: unknown})[]>([]);
const currentShownCallResultIndex = ref<number>(-1);
const currentShownCallResult = computed(() => callResults.value[currentShownCallResultIndex.value]);
const isCallingFunction = ref(false);

async function handleFunctionCall(fn: unknown) {
    if (!isFunction(fn)) {
        throw new Error('Value is not a function');
    }
    let func = getCollapsedValue(fn) as (...args: unknown[]) => unknown;
    if (props.methodParentInstance) {
        func = func.bind(props.methodParentInstance);
    }

    isCallingFunction.value = true;
    callArgs.value = props.name == "create" ? ["todo remove"] : [];
    try {
      const res = await func(...callArgs.value);
      console.log('Function call result:', res);
      callResults.value = [...callResults.value, {type: 'value', value: res}];
    }
    catch (error) {
        console.error('Function call error:', error);
        callResults.value = [...callResults.value, {type: 'error', error}];
    }

    if (currentShownCallResultIndex.value == callResults.value.length - 2) {
      currentShownCallResultIndex.value = callResults.value.length - 1;
    }
    isCallingFunction.value = false;
}

function resetFunctionResults() {
    callResults.value = [];
    currentShownCallResultIndex.value = -1;
}

</script>


<template>
  <Card class="gap-2 py-4 bg-card/50"
    :class="{ 'border-dashed': isDebug }"
    data-datex-value-card>
    <CardHeader
      v-if="showValueHeader(value)"
      class="min-w-0 px-4"
      :class="{ 'cursor-grab active:cursor-grabbing': isSharedContainer(value) }"
      :draggable="isSharedContainer(value)"
      @dragstart="handleDragStart">
      <CardTitle class="min-w-0 text-sm leading-tight flex flex-wrap justify-between items-center gap-2">
        <span class="group flex min-w-0 max-w-full items-center gap-2" :class="{'cursor-pointer': isFunction(value)}" @click="isFunction(value) && handleFunctionCall(value)">
          <component
            :is="getValueIcon(value)"
            class="inline-block size-5 shrink-0"
            :style="{ color: getValueIconColor(value) }"
            :class="{'group-hover:fill-current/50 group-active:fill-current': isFunction(value)}"
             />
          <span class="truncate" :title="name || (isSharedContainer(value) ? `$${value.pointerAddress}` : '')">
            {{ name || (isSharedContainer(value) ? `$${value.pointerAddress}` : '') }}
          </span>
          <Loader2 v-if="isCallingFunction" class="inline-block h-4 w-4 shrink-0 animate-spin opacity-75" />
        </span>
        <div class="flex items-center gap-2">
            <span v-for="prefix in valueData.prefixes" :key="prefix"
                class="rounded px-1.5 py-0.5 text-xs font-medium bg-blue-400/10"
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
          <div class="mt-2 flex flex-col gap-2">
            <DatexValue v-for="[key, val] of getClassInstanceProperties(value)" :key="key"
              :value="val"
              :name="key"
              :isDebug="isDebug"
              :methodParentInstance="value"
            />
          </div>
        </template>
      </template>
      <div v-if="currentShownCallResult" class="mt-4 flex flex-col gap-1">
        <DatexValue v-if="currentShownCallResult.type === 'value'" compact :value="currentShownCallResult.value" class="bg-background/70 border-none" />

        <div
            v-else
            class="card mb-0 border-rose-500/20 border-2 bg-rose-500/20 text-rose-500"
        >
            {{
          currentShownCallResult.error
        }}
        </div>
      </div>
      <div v-if="callResults.length" class="flex gap-2 mt-1 items-center justify-end text-muted-foreground">
        <!--chrewvon left/right to jump to results-->
        <template v-if="callResults.length > 1">
          <Button size="sm" variant="ghost" @click="currentShownCallResultIndex = Math.max(currentShownCallResultIndex - 1, 0)">
            <ChevronLeftIcon class="w-4 h-4" />
          </Button>
          <div>{{ currentShownCallResultIndex + 1 }} / {{ callResults.length }}</div>
          <Button size="sm" variant="ghost" @click="currentShownCallResultIndex = Math.min(currentShownCallResultIndex + 1, callResults.length - 1)">
            <ChevronRightIcon class="w-4 h-4" />
          </Button>
        </template>
        <Button size="sm" variant="ghost" @click="resetFunctionResults()">
          <BanIcon class="w-4 h-4" />
        </Button>
      </div>

    </CardContent>
  </Card>
</template>
