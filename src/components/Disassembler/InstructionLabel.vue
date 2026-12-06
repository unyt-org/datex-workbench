<script setup lang="ts">
import { getInstructionColor } from '@/lib/instruction-types';
import { copyBytesAsHex } from '@/lib/clipboard';
import { Copy } from '@lucide/vue';
import type { Span } from '@unyt/datex/runtime';
import { useI18n } from 'vue-i18n';
import { toast } from 'vue-sonner';

const props = defineProps<{
    name: string;
    meta: string | null;
    dxb: Uint8Array;
    span: Span;
}>();

const { t } = useI18n();

async function copyInstruction() {
    try {
        await copyBytesAsHex(props.dxb.subarray(props.span.start, props.span.end));
        toast.success(t('disassembler.copiedHex'));
    } catch (error) {
        console.error('Failed to copy instruction as hex:', error);
        toast.error(t('disassembler.failedToCopyHex'));
    }
}
</script>

<template>
    <span class="font-mono flex ml-1 wrap-break-word" :class="{ italic: name.startsWith('TYPE.') }">
        <span :style="{ color: getInstructionColor(name, true) }">{{ name }}</span>
        <span v-if="meta" class="ml-1.5 whitespace-break-spaces">
            {{ meta }}
        </span>
        <button
            type="button"
            class="ml-1 inline-flex shrink-0 self-start cursor-pointer rounded p-0.5 text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover/instruction:opacity-100"
            :title="t('disassembler.copyHex')"
            :aria-label="t('disassembler.copyHex')"
            @click.stop.prevent="copyInstruction"
        >
            <Copy class="size-4" />
        </button>
    </span>
</template>
