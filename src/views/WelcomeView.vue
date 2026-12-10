<script setup lang="ts">
import { useRouter } from 'vue-router';
import IconLogo from '@/components/icons/IconLogo.vue';
import { useI18n } from 'vue-i18n';
import { sidebarItems } from '@/lib/sidebar-items';
import EndpointSearch from '@/components/Endpoints/EndpointSearch.vue';
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from 'reka-ui';
import { activeEndpoint } from '@/lib/inspector/mod';
import { useEndpointConnectionStatus } from '@/lib/composables/use-endpoint-connection-status';
import { ref, shallowRef, watch } from 'vue';
import { Datex } from '@/lib/runtime';
import DatexValue from '@/components/DatexValues/DatexValue.vue';

const { t } = useI18n();
const router = useRouter();

const selectedTab = ref<'api' | 'quick-actions'>('quick-actions');
const quickActionItems = ['repl', 'networkInspector']; // , 'memory', 'about'];

const quickActions = sidebarItems
    .filter((item) => quickActionItems.includes(item.key))
    .sort((a, b) => quickActionItems.indexOf(a.key) - quickActionItems.indexOf(b.key));

type ApiItem = {
    key: string;
    value: unknown;
};

const apiItems = shallowRef<ApiItem[]>([]);
const { isConnected } = useEndpointConnectionStatus(activeEndpoint);
watch(
    [activeEndpoint, isConnected],
    async ([endpoint, connected], _previous, onCleanup) => {
        let cancelled = false;
        onCleanup(() => {
            cancelled = true;
        });
        apiItems.value = [];
        selectedTab.value = 'quick-actions';
        if (endpoint && connected) {
            try {
                const publicEndpointEntries = await Datex.execute<Map<string, unknown>>(
                    endpoint.toString() + '->entries()',
                );
                if (cancelled) return;
                const publicEndpointKeyValues = publicEndpointEntries.entries().toArray();
                apiItems.value = publicEndpointKeyValues
                    .map(([key, value]) => ({ key, value }))
                    .sort((a, b) => Number(a.key === 'inspector') - Number(b.key === 'inspector'));
                const hasApi = apiItems.value.filter((item) => item.key !== 'inspector').length > 0;
                selectedTab.value = hasApi ? 'api' : 'quick-actions';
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

function navigate(route: string | null) {
    if (route) router.push(route);
}
</script>

<template>
    <main class="flex min-h-full w-full shrink-0 items-center justify-center bg-background p-8">
        <div class="flex w-full max-w-xl flex-col items-center justify-center gap-12">
            <!-- Header -->
            <div class="flex flex-col items-center gap-2 text-center">
                <div class="flex items-center gap-3">
                    <IconLogo />
                    <h1 class="text-3xl font-semibold tracking-tight text-foreground">
                        DATEX Workbench
                    </h1>
                </div>
                <i18n-t
                    keypath="welcome.subtitle"
                    scope="global"
                    tag="p"
                    class="text-sm text-muted-foreground"
                >
                    <template #runtime>
                        <a
                            href="https://datex.unyt.org"
                            target="_blank"
                            class="hover:text-foreground transition-colors"
                            >{{ t('welcome.runtime') }}</a
                        >
                    </template>
                </i18n-t>
            </div>

            <!-- Endpoint search -->
            <EndpointSearch fullWidth />

            <TabsRoot v-model="selectedTab" class="w-full min-w-0 max-w-xl">
                <TabsList class="mb-4 flex items-center gap-3" :aria-label="t('welcome.sections')">
                    <TabsTrigger
                        v-if="apiItems.length > 0"
                        value="api"
                        class="text-xs font-semibold uppercase tracking-wide cursor-pointer text-gray-500 hover:text-gray-400 data-[state=active]:text-foreground"
                    >
                        {{ t('welcome.api') }}
                    </TabsTrigger>
                    <TabsTrigger
                        value="quick-actions"
                        class="text-xs font-semibold uppercase tracking-wide cursor-pointer text-gray-500 hover:text-gray-400 data-[state=active]:text-foreground"
                    >
                        {{ t('welcome.quickActions') }}
                    </TabsTrigger>
                </TabsList>
                <div class="grid grid-cols-[minmax(0,1fr)]">
                    <TabsContent
                        force-mount
                        value="api"
                        class="col-start-1 row-start-1 min-w-0 text-sm text-muted-foreground data-[state=inactive]:invisible flex flex-col gap-3"
                    >
                        <DatexValue v-for="item in apiItems"
                            :key="item.key"
                            :value="item.value"
                            :name="item.key"
                            :isDebug="item.key === 'inspector'"
                        />
                    </TabsContent>
                    <TabsContent
                        force-mount
                        value="quick-actions"
                        class="col-start-1 row-start-1 min-w-0 data-[state=inactive]:invisible"
                    >
                        <div class="grid grid-cols-2 gap-3">
                            <button
                                v-for="action in quickActions"
                                :key="action.label"
                                class="group flex flex-col gap-2 rounded-lg border border-border bg-card p-4 text-left transition-all hover:border-primary/50 hover:bg-accent cursor-pointer"
                                @click="navigate(action.path)"
                            >
                                <!-- Icon -->
                                <div class="flex items-center justify-between">
                                    <div
                                        class="flex h-8 w-8 items-center justify-center rounded-md bg-primary/10 text-primary"
                                    >
                                        <component :is="action.icon" :size="28" class="h-4 w-4" />
                                    </div>
                                    <svg
                                        class="h-4 w-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        stroke-width="2"
                                    >
                                        <line x1="5" y1="12" x2="19" y2="12" />
                                        <polyline points="12 5 19 12 12 19" />
                                    </svg>
                                </div>

                                <!-- Text -->
                                <div>
                                    <p class="font-medium text-foreground">{{ t(action.label) }}</p>
                                    <p class="text-sm text-muted-foreground">
                                        {{ t(action.description) }}
                                    </p>
                                </div>
                            </button>
                        </div>
                    </TabsContent>
                </div>
            </TabsRoot>
        </div>
    </main>
</template>
