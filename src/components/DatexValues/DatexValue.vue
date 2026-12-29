
<script setup lang="ts">
import DatexSource from './DatexSource.vue';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { OwnedSharedContainer, ReferencedSharedContainer } from '@unyt/datex/shared-container';
import { PackageLiveIcon } from '../custom-icons/package-live.ts';
import { BanIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, Loader2, NewspaperIcon, PackageIcon, PlayIcon } from '@lucide/vue';
import type { LucideIcon } from '@lucide/vue';
import { computed, effect, ref, shallowRef, useId, watch } from 'vue';
import { formatValue } from '@/lib/format-utils.ts';
import { useFunctionCall } from './useFunctionCall';
import datexDark from '@/assets/datex-dark-color-theme.json';
import datexLight from '@/assets/datex-light-color-theme.json';
import Button from '../ui/button/Button.vue';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useI18n } from 'vue-i18n';
import { Tagged } from '@unyt/datex/lib';
import { Datex } from '@/lib/runtime.ts';

const { t } = useI18n();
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

const version = shallowRef(0);

const address = computed(() =>
  Datex.dif.getPointerAddressForValue(props.value as any)
);

watch(
  address,
  (addr, _oldAddr, onCleanup) => {
    if (!addr) return;

    try {
      const observerId = Datex.dif.observePointer(addr, () => {
        version.value++;
      });
      onCleanup(() => Datex.dif.unobservePointer(addr, observerId));
    } catch {
      // temporary solution: probably immutable, nothing to observe
    }
  },
  { immediate: true }
);

const valueData = computed(() => {
  void version.value;

  const valueString = formatValue(props.value);
  const { value, prefixes } = separatePrefixesFromValueString(valueString);
  return { value: removeFunctionNameFromValueString(value), prefixes };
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

function getClassInstanceMethods(value: unknown): [string, unknown][] {
    value = getCollapsedValue(value);
    if (!isClassInstance(value) || (value as object).constructor === Tagged) return [];
    const prototype = Object.getPrototypeOf(value);
    return Object.entries(Object.getOwnPropertyDescriptors(prototype)).filter(
        ([name, descriptor]) => {
          if (name === 'constructor') return false;
          // skip getters/setters
          if (descriptor.get || descriptor.set) return false;
          return true;
        }
    ).map(([name]) => [name, prototype[name]]);
}

const classInstanceMethods = computed(() => getClassInstanceMethods(props.value));
const methodsExpanded = ref(true);
const methodsId = useId();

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
    if (props.compact && !(isFunction(value) || isSharedContainer(value) || isClass(value) || classInstanceMethods.value.length > 0)) {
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


const {
    functionSignature,
    argumentInputs,
    hasArgumentInputs,
    resetArguments,
    argumentExpressions,
    argumentErrors,
    editingArguments,
    setArgumentElement,
    editArgument,
    finishEditingArgument,
    updateArgument,
    callResults,
    currentShownCallResultIndex,
    currentShownCallResult,
    showCallResult,
    isCallingFunction,
    handleFunctionCall,
    resetFunctionResults,
} = useFunctionCall({
    value: () => props.value,
    source: () => valueData.value.value,
    isFunction,
    collapseValue: getCollapsedValue,
    methodParentInstance: () => props.methodParentInstance,
});

</script>


<template>
  <Card class="gap-2 py-4 bg-card/50 text-sm"
    :class="{ 'border-dashed': isDebug }"
    data-datex-value-card>
    <CardHeader
      v-if="showValueHeader(value)"
      class="min-w-0 px-4"
      :class="{ 'cursor-grab active:cursor-grabbing': isSharedContainer(value) }"
      :draggable="isSharedContainer(value)"
      @dragstart="handleDragStart">
      <CardTitle class="min-w-0 text-sm leading-tight flex flex-wrap justify-between items-center gap-2">
        <component
          :is="isFunction(value) ? 'button' : 'span'"
          :type="isFunction(value) ? 'button' : undefined"
          :aria-label="isFunction(value) ? (name ? t('datexValue.callNamed', { name }) : t('datexValue.callFunction')) : undefined"
          class="group flex min-w-0 max-w-full items-center gap-2 text-left"
          :class="{'cursor-pointer': isFunction(value)}"
          @click="isFunction(value) && handleFunctionCall(value)">
          <component
            :is="getValueIcon(value)"
            class="inline-block size-5 shrink-0"
            :style="{ color: getValueIconColor(value) }"
            :class="{'group-hover:fill-current/50 group-active:fill-current': isFunction(value), 'fill-current!': isCallingFunction}"
             />
          <span class="truncate" :title="name || (isSharedContainer(value) ? `$${value.pointerAddress}` : '')">
            {{ name || (isSharedContainer(value) ? `$${value.pointerAddress}` : '') }}
          </span>
          <Loader2 v-if="isCallingFunction" class="inline-block h-4 w-4 shrink-0 animate-spin opacity-75" />
        </component>
        <div class="flex items-center gap-2">
            <span v-for="prefix in valueData.prefixes" :key="prefix"
                class="rounded px-1.5 py-0.5 text-xs font-medium bg-blue-400/10"
                :style="{ color: datexKeywordColor }">
              {{ prefix }}
            </span>
            <button
              v-if="classInstanceMethods.length > 0"
              type="button"
              :aria-label="t(methodsExpanded ? 'datexValue.collapseMethods' : 'datexValue.expandMethods')"
              :aria-expanded="methodsExpanded"
              :aria-controls="methodsId"
              class="inline-flex cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground"
              @click.stop="methodsExpanded = !methodsExpanded"
            >
              <component :is="methodsExpanded ? ChevronDownIcon : ChevronRightIcon" class="size-4" />
            </button>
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
        <div v-if="functionSignature" class="font-mono whitespace-pre-wrap pb-1">
          <DatexSource :valueString="functionSignature.prefix" class="inline [&_pre]:inline [&_pre]:whitespace-pre-wrap" />
          <template v-for="(parameter, index) in functionSignature.parameters" :key="index">
            <button
              type="button"
              :aria-label="t('datexValue.editArgument', { name: parameter.name })"
              class="cursor-pointer rounded hover:bg-accent"
              @click="editArgument(index)"
            >{{ parameter.leading }}</button>
            <input
              v-if="editingArguments[index]"
              :ref="element => setArgumentElement(index, element)"
              :value="argumentInputs[index] ?? ''"
              :placeholder="parameter.type"
              :aria-label="t('datexValue.argument', { name: parameter.name })"
              :aria-invalid="!!argumentErrors[index]"
              :title="argumentErrors[index]"
              class="inline-block h-[1lh] w-32 max-w-full rounded border border-border bg-background px-1 text-foreground outline-none focus:border-primary aria-invalid:border-rose-500"
              @input="updateArgument(index, $event)"
              @blur="finishEditingArgument(index)"
              @keydown.enter.prevent="finishEditingArgument(index)"
            />
            <button
              v-else
              type="button"
              :aria-label="t('datexValue.setArgument', { name: parameter.name })"
              :title="argumentErrors[index]"
              class="cursor-pointer rounded underline decoration-dotted decoration-muted-foreground/40 underline-offset-[6px] hover:bg-accent"
              @click="editArgument(index)"
            >
              <DatexSource
                v-if="argumentInputs[index]?.trim()"
                :key="argumentExpressions[index]"
                :valueString="argumentExpressions[index]"
                class="inline [&_pre]:inline [&_pre]:whitespace-pre-wrap"
              />
              <template v-else>{{ parameter.type }}</template>
            </button>
            <span>{{ parameter.trailing }}{{ index < functionSignature.parameters.length - 1 ? ',' : '' }}</span>
          </template>
          <DatexSource :valueString="functionSignature.suffix" class="inline [&_pre]:inline [&_pre]:whitespace-pre-wrap" />
          <Tooltip v-if="hasArgumentInputs">
          <TooltipTrigger as-child>
          <button
            type="button"
            :aria-label="t('datexValue.clearArguments')"
            class="ml-2 inline-flex cursor-pointer items-center justify-center align-[-0.125em] text-muted-foreground hover:text-foreground"
            @click.stop="resetArguments"
          >
            <BanIcon class="size-3.5" :stroke-width="3" />
          </button>
          </TooltipTrigger>
          <TooltipContent>{{ t('datexValue.clearArguments') }}</TooltipContent>
          </Tooltip>
        </div>
        <DatexSource v-else :valueString="valueData.value" class="whitespace-pre-wrap [&_pre]:whitespace-pre-wrap" />
        <template v-if="classInstanceMethods.length > 0">
          <div v-show="methodsExpanded" :id="methodsId" class="mt-2 flex flex-col gap-2">
            <DatexValue v-for="[key, val] of classInstanceMethods" :key="key"
              :value="val"
              :name="key"
              :isDebug="isDebug"
              :methodParentInstance="value"
            />
          </div>
        </template>
      </template>
      <div v-if="currentShownCallResult" class="mt-4 flex flex-col gap-1">
        <div v-if="callResults.length" class="flex gap-2 items-center justify-end text-muted-foreground">
          <template v-if="callResults.length > 1">
            <Button size="sm" variant="ghost" :aria-label="t('datexValue.previousResult')" @click="showCallResult(currentShownCallResultIndex - 1)">
              <ChevronLeftIcon class="w-4 h-4" />
            </Button>
            <div>{{ currentShownCallResultIndex + 1 }} / {{ callResults.length }}</div>
            <Button size="sm" variant="ghost" :aria-label="t('datexValue.nextResult')" @click="showCallResult(currentShownCallResultIndex + 1)">
              <ChevronRightIcon class="w-4 h-4" />
            </Button>
          </template>
          <Tooltip>
          <TooltipTrigger as-child>
          <Button size="sm" variant="ghost" :aria-label="t('datexValue.clearResults')" @click="resetFunctionResults()">
            <BanIcon class="w-4 h-4" />
          </Button>
          </TooltipTrigger>
          <TooltipContent>{{ t('datexValue.clearResults') }}</TooltipContent>
          </Tooltip>
        </div>
        <KeepAlive>
          <DatexValue v-if="currentShownCallResult.type === 'value' && currentShownCallResult.value !== undefined" :key="currentShownCallResultIndex" compact :value="currentShownCallResult.value" class="bg-background/70 border-none" />
          <div v-else-if="currentShownCallResult.type === 'value' && currentShownCallResult.value === undefined" :key="currentShownCallResultIndex + '-undefined'" compact :value="currentShownCallResult.value" class="px-4 py-3 bg-background/70 border-none rounded-lg text-muted-foreground">
            No result
          </div>
        </KeepAlive>

        <div
            v-if="currentShownCallResult.type === 'error'"
            class="card mb-0 border-rose-500/20 border-2 bg-rose-500/20 text-rose-500"
        >
            {{
          currentShownCallResult.error
        }}
        </div>
      </div>
    </CardContent>
  </Card>
</template>
