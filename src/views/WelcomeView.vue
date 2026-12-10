<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import IconLogo from '@/components/icons/IconLogo.vue';
import EndpointSearch from '@/components/Endpoints/EndpointSearch.vue';
import EndpointApi from '@/components/Endpoints/EndpointApi.vue';
import { ref, useTemplateRef } from 'vue';
import { useRouter } from 'vue-router';
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from 'reka-ui';
import { BanIcon } from '@lucide/vue';
import { sidebarItems } from '@/lib/sidebar-items';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

const { t } = useI18n();
const router = useRouter();
const selectedTab = ref<'api' | 'quick-actions'>('quick-actions');
const hasApiEntries = ref(false);
const hasApiState = ref(false);
const api = useTemplateRef('api');
const quickActionItems = ['repl', 'networkInspector'];
const quickActions = sidebarItems
    .filter((item) => quickActionItems.includes(item.key))
    .sort((a, b) => quickActionItems.indexOf(a.key) - quickActionItems.indexOf(b.key));

function updateApiAvailability(state: { hasEntries: boolean; hasPublicApi: boolean }) {
    hasApiEntries.value = state.hasEntries;
    selectedTab.value = state.hasPublicApi ? 'api' : 'quick-actions';
}
</script>

<template>
    <main class="flex min-h-full w-full shrink-0 items-start justify-center bg-background page-padding pt-6 md:items-center md:p-8">
        <div class="flex w-full max-w-xl flex-col items-center justify-center gap-12 md:max-w-2xl">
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

            <EndpointSearch fullWidth />
            <TabsRoot v-model="selectedTab" class="w-full min-w-0">
                <div class="mb-4 flex items-center justify-between gap-3">
                    <TabsList class="flex items-center gap-3" :aria-label="t('welcome.sections')">
                        <TabsTrigger
                            v-if="hasApiEntries"
                            value="api"
                            class="text-xs font-semibold uppercase tracking-wide cursor-pointer text-gray-500 hover:text-gray-400 data-[state=active]:text-foreground"
                            >{{ t('welcome.api') }}</TabsTrigger
                        >
                        <TabsTrigger
                            value="quick-actions"
                            class="text-xs font-semibold uppercase tracking-wide cursor-pointer text-gray-500 hover:text-gray-400 data-[state=active]:text-foreground"
                            >{{ t('welcome.quickActions') }}</TabsTrigger
                        >
                    </TabsList>
                    <Tooltip v-if="selectedTab === 'api' && hasApiState">
                        <TooltipTrigger as-child>
                            <button
                                type="button"
                                :aria-label="t('datexValue.resetAll')"
                                class="inline-flex cursor-pointer items-center justify-center pr-2 text-muted-foreground hover:text-foreground"
                                @click="api?.reset()"
                            >
                                <BanIcon class="size-3.5" :stroke-width="3" />
                            </button>
                        </TooltipTrigger>
                        <TooltipContent>{{ t('datexValue.resetAll') }}</TooltipContent>
                    </Tooltip>
                </div>
                <div class="grid grid-cols-[minmax(0,1fr)]">
                    <TabsContent
                        v-show="selectedTab === 'api'"
                        force-mount
                        value="api"
                        class="col-start-1 row-start-1 min-w-0"
                    >
                        <EndpointApi
                            ref="api"
                            @availability="updateApiAvailability"
                            @state-change="hasApiState = $event"
                        />
                    </TabsContent>
                    <TabsContent
                        v-show="selectedTab === 'quick-actions'"
                        force-mount
                        value="quick-actions"
                        class="col-start-1 row-start-1 min-w-0"
                    >
                        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <button
                                v-for="action in quickActions"
                                :key="action.label"
                                class="group flex flex-col gap-2 rounded-lg border border-border bg-card p-4 text-left transition-all hover:border-primary/50 hover:bg-accent cursor-pointer"
                                @click="action.path && router.push(action.path)"
                            >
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
