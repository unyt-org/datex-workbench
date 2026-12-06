<script setup lang="ts">
import { Copy } from '@lucide/vue';
import { useI18n } from 'vue-i18n';
import { toast } from 'vue-sonner';
import { Button } from '@/components/ui/button';
import { copyBytesAsHex } from '@/lib/clipboard';

const props = defineProps<{
    blockData: Uint8Array;
}>();

const { t } = useI18n();

async function copyBlock() {
    try {
        await copyBytesAsHex(props.blockData);
        toast.success(t('block.copiedHex'));
    } catch (error) {
        console.error('Failed to copy block as hex:', error);
        toast.error(t('block.failedToCopyHex'));
    }
}
</script>

<template>
    <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        :title="t('block.copyHex')"
        :aria-label="t('block.copyHex')"
        @click="copyBlock"
    >
        <Copy class="size-4" />
    </Button>
</template>
