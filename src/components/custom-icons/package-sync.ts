import { createLucideIcon } from '@lucide/vue';
import { packageOutline } from './package-outline';

export const PackageSync = createLucideIcon('package-sync', [
    ...packageOutline,
    ['path', { d: 'M16 17a3 3 0 0 1 5.12-2.12L22 16' }],
    ['path', { d: 'M22 14v2h-2' }],
    ['path', { d: 'M22 17a3 3 0 0 1-5.12 2.12L16 18' }],
    ['path', { d: 'M16 20v-2h2' }],
]);

export { PackageSync as PackageSyncIcon };
