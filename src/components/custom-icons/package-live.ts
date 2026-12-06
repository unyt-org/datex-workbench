import { createLucideIcon } from '@lucide/vue';
import { packageOutline } from './package-outline';

export const PackageLive = createLucideIcon('package-live', [
    ...packageOutline,
    ['circle', { cx: '19', cy: '17', r: '2.5', fill: 'currentColor', stroke: 'none' }],
]);

export { PackageLive as PackageLiveIcon };
