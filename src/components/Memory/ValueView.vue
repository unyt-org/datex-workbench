<template>
    <DatexSource :value="currentValue" />
</template>

<script setup lang="ts">
import { ref } from 'vue';
import type { BaseSharedContainer } from '@unyt/datex/shared-container';
import type { Shared } from '@unyt/datex';
import DatexSource from '../DatexValues/DatexSource.vue';

const props = defineProps<{
    value: BaseSharedContainer<unknown, Shared.SharedContainerMutability>;
}>();

const currentValue = ref(props.value.value);

try {
    props.value.observe((newValue) => {
        console.log('value changed', newValue);
        // FIXME: value updates
        setTimeout(() => {
            currentValue.value = newValue;
        }, 0);
    });
} catch (error) {
    console.error('Failed to observe value', error);
}
</script>
