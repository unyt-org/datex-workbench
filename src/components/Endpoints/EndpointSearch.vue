<script setup lang="ts">
import { CheckIcon, ChevronDownIcon, XIcon, Loader2 } from '@lucide/vue';
import { useEndpointSearch } from '@/lib/composables/use-endpoint-search';
import { Button } from '@/components/ui/button';
import {
    ComboboxEmpty,
    ComboboxGroup,
    ComboboxInput,
    ComboboxItem,
    ComboboxItemIndicator,
    ComboboxList,
    ComboboxViewport,
} from '@/components/ui/combobox';
import { Combobox, ComboboxTrigger, ComboboxAnchor } from '@/components/ui/combobox';
import EndpointLabel from './EndpointLabel.vue';
import { useEndpointConnectionStatus } from '@/lib/composables/use-endpoint-connection-status.ts';
import { removeEndpoint } from '@/lib/inspector/mod.ts';

defineProps<{
    fullWidth?: boolean;
    noBorder?: boolean;
}>();

const { groupedEndpoints, selectedEndpoint, search, searchEndpoint, isDiscoveredEndpoint } =
    useEndpointSearch();

// triggers ping requests for currently searching endpoint so that it appears in the list when reachable
useEndpointConnectionStatus(() => searchEndpoint?.value);
</script>
<template>
    <Combobox
        class="no-drag"
        v-model="selectedEndpoint"
        by="endpoint"
        :class="fullWidth ? 'w-full!' : ''"
    >
        <ComboboxAnchor as-child>
            <ComboboxTrigger as-child>
                <Button
                    :variant="noBorder ? 'ghost' : 'outline'"
                    class="h-9 w-full! max-w-none justify-between px-2.5"
                    :class="fullWidth ? 'w-full!' : ''"
                >
                    <template v-if="selectedEndpoint">
                        <div class="flex items-center gap-3">
                            <EndpointLabel :endpoint="selectedEndpoint.endpoint" />
                        </div>
                    </template>
                    <template v-else> Select endpoint </template>
                    <ChevronDownIcon class="text-muted-foreground" />
                </Button>
            </ComboboxTrigger>
        </ComboboxAnchor>
        <ComboboxList
            class="w-max min-w-[min(max(300px,var(--reka-combobox-trigger-width)),calc(100vw_-_2rem))] max-w-[calc(100vw_-_2rem)]"
            align="end"
        >
            <ComboboxInput v-model="search" placeholder="Find endpoints..." />
            <ComboboxViewport class="max-h-[260px]">
                <ComboboxEmpty>
                    <!--<div v-if="searchEndpoint">
            <Button
              variant="outline"
              @click="connectInspector(searchEndpoint)"
              :disabled="searchEndpointIsConnected === false"
            >
              <div class="flex items-center gap-2">
                <ChevronsLeftRightEllipsisIcon />
                Connect to <EndpointLabel :endpoint="searchEndpoint" />
              </div>
            </Button>
          </div>-->
                    <div class="text-muted-foreground flex items-center gap-2 justify-center">
                        Searching for endpoints
                        <Loader2 class="h-4 w-4 animate-spin" />
                    </div>
                </ComboboxEmpty>
                <template v-for="endpointGroup in groupedEndpoints">
                    <ComboboxGroup
                        v-if="endpointGroup.endpoints.length > 0"
                        :key="endpointGroup.label"
                        :heading="endpointGroup.label"
                    >
                        <ComboboxItem
                            class="group flex items-center justify-between gap-3"
                            v-for="endpoint in endpointGroup.endpoints"
                            :key="endpoint.endpoint.toString()"
                            :value="endpoint"
                        >
                            <EndpointLabel class="min-w-0 flex-1" :endpoint="endpoint.endpoint" />
                            <div class="flex shrink-0 items-center">
                                <span
                                    v-if="
                                        selectedEndpoint?.endpoint?.toString() !==
                                            endpoint.endpoint.toString() &&
                                        endpoint.endpoint.toString() !== '@@local' &&
                                        endpointGroup.editable &&
                                        (endpointGroup.allowDiscoveredRemoval ||
                                            !isDiscoveredEndpoint(endpoint.endpoint))
                                    "
                                    role="button"
                                    tabindex="0"
                                    :aria-label="`Remove endpoint ${endpoint.endpoint.toString()}`"
                                    class="flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:bg-rose-500/10 hover:text-rose-500 dark:hover:text-rose-400"
                                    @click.stop="removeEndpoint(endpoint.endpoint)"
                                    @keydown.enter.stop.prevent="removeEndpoint(endpoint.endpoint)"
                                    @keydown.space.stop.prevent="removeEndpoint(endpoint.endpoint)"
                                >
                                    <XIcon class="h-4 w-4" />
                                </span>
                                <ComboboxItemIndicator
                                    class="flex h-7 w-7 items-center justify-center"
                                >
                                    <CheckIcon />
                                </ComboboxItemIndicator>
                            </div>
                        </ComboboxItem>
                    </ComboboxGroup>
                </template>
            </ComboboxViewport>
        </ComboboxList>
    </Combobox>
</template>
