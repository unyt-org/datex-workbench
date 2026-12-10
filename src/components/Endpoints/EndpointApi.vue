<script setup lang="ts">
import { computed, provide, ref, shallowReactive, shallowRef, watch } from 'vue';
import { activeEndpoint } from '@/lib/inspector/mod';
import { useEndpointConnectionStatus } from '@/lib/composables/use-endpoint-connection-status';
import { Datex } from '@/lib/runtime';
import DatexValue from '@/components/DatexValues/DatexValue.vue';
import { functionStateRegistryKey } from '@/components/DatexValues/useFunctionCall';

const emit = defineEmits<{
    availability: [state: { hasEntries: boolean; hasPublicApi: boolean }];
    stateChange: [hasState: boolean];
}>();

const apiItems = shallowRef<{ key: string; value: unknown }[]>([]);
const apiTreeVersion = ref(0);
const functionStates = shallowReactive(new Set<symbol>());
provide(functionStateRegistryKey, functionStates);

watch(
    computed(() => functionStates.size > 0),
    (hasState) => emit('stateChange', hasState),
    { immediate: true },
);

const { isConnected } = useEndpointConnectionStatus(activeEndpoint);
watch(
    [activeEndpoint, isConnected],
    async ([endpoint, connected], _previous, onCleanup) => {
        let cancelled = false;
        onCleanup(() => {
            cancelled = true;
        });
        apiItems.value = [];
        emit('availability', { hasEntries: false, hasPublicApi: false });
        if (endpoint && connected) {
            try {
                const entries = await Datex.execute<Map<string, unknown>>(
                    endpoint.toString() + '->entries()',
                );
                if (cancelled) return;
                apiItems.value = entries
                    .entries()
                    .toArray()
                    .map(([key, value]) => ({ key, value }))
                    .sort((a, b) => Number(a.key === 'inspector') - Number(b.key === 'inspector'));
                emit('availability', {
                    hasEntries: apiItems.value.length > 0,
                    hasPublicApi: apiItems.value.some((item) => item.key !== 'inspector'),
                });
            } catch (error) {
                console.error(
                    'Failed to load public entries for endpoint',
                    endpoint.toString(),
                    error,
                );
            }
        }
    },
    { immediate: true },
);

function reset() {
    apiTreeVersion.value++;
}

defineExpose({ reset });
</script>

<template>
    <div :key="apiTreeVersion" class="flex min-w-0 flex-col gap-3 text-sm text-muted-foreground">
        <DatexValue
            v-for="item in apiItems"
            :key="item.key"
            :value="item.value"
            :name="item.key"
            :isDebug="item.key === 'inspector'"
        />
    </div>
</template>
