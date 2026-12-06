export async function copyBytesAsHex(bytes: Uint8Array): Promise<void> {
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    await navigator.clipboard.writeText(hex);
}
