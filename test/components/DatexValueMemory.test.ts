import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, shallowMount } from '@vue/test-utils';
import { nextTick, reactive } from 'vue';
import DatexValue from '@/components/DatexValues/DatexValue.vue';
import MemoryView from '@/components/Memory/MemoryView.vue';

const mocks = vi.hoisted(() => {
    class SharedContainer {
        constructor(public value: unknown, public pointerAddress: string) {}
    }

    return {
        OwnedSharedContainer: class extends SharedContainer {},
        ReferencedSharedContainer: class extends SharedContainer {},
    };
});

vi.mock('@unyt/datex/shared-container', () => mocks);
vi.mock('@/lib/format-utils.ts', () => ({ formatValue: (value: unknown) => String(value) }));
vi.mock('@/components/DatexValues/DatexSource.vue', () => ({ default: { template: '<pre />' } }));
vi.mock('@/lib/memory', () => ({ getAllPointers: () => pointers }));
vi.mock('@/utils/windowControlsOverlay.ts', () => ({ useWindowControlsOverlay: () => false }));
vi.mock('@/components/Endpoints/StandaloneWindowHeader.vue', () => ({ default: { template: '<div />' } }));
vi.mock('@/components/Endpoints/EndpointSearch.vue', () => ({ default: { template: '<div />' } }));

const pointers = reactive(new Map<string, {
    value: { deref: () => { withOwnership: (ownership: number) => unknown } | undefined },
    maxOwnership: number,
}>());

describe('DatexValue headers', () => {
    it('uses the pointer ID for unnamed shared values but prefers explicit names', async () => {
        const shared = new mocks.OwnedSharedContainer('content', 'abc');
        const wrapper = mount(DatexValue, { props: { value: shared } });

        expect(wrapper.text()).toContain('$abc');
        expect(wrapper.find('[draggable]').attributes('draggable')).toBe('true');

        await wrapper.setProps({ name: 'Named value' });
        expect(wrapper.text()).toContain('Named value');
        expect(wrapper.text()).not.toContain('$abc');

        await wrapper.setProps({ value: 'plain value', name: undefined });
        expect(wrapper.text()).not.toContain('$abc');
        expect(wrapper.find('[draggable]').attributes('draggable')).toBe('false');
    });
});

describe('Memory inspector', () => {
    beforeEach(() => pointers.clear());

    it('renders live cached pointers with their ownership and skips collected values', async () => {
        const shared = new mocks.OwnedSharedContainer('content', 'abc');
        const withOwnership = vi.fn(() => shared);
        pointers.set('abc', { value: { deref: () => ({ withOwnership }) }, maxOwnership: 2 });
        pointers.set('collected', { value: { deref: () => undefined }, maxOwnership: 0 });

        const wrapper = shallowMount(MemoryView);
        expect(withOwnership).toHaveBeenCalledWith(2);
        expect(wrapper.findAllComponents(DatexValue)).toHaveLength(1);
        expect(wrapper.findComponent(DatexValue).props('value')).toBe(shared);
        expect(wrapper.findComponent(DatexValue).props('name')).toBeUndefined();

        pointers.delete('abc');
        await nextTick();
        expect(wrapper.findAllComponents(DatexValue)).toHaveLength(0);
    });
});
