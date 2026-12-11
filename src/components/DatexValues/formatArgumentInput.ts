/**
 * Wraps specific value types into DATEX expressions
 * e.g. 42 -> 42_u32 for integer/u32
 * or hello -> "hello" for text
 */
export function formatArgumentInput(input: string, type: string): string {
    if (type.trim() === 'text') {
        return JSON.stringify(input);
    }

    const integerType = /^integer\/([ui](?:8|16|32|64|128))$/.exec(type.trim());
    if (integerType && /^[+-]?(?:\d+|0[xX][\da-fA-F]+)$/.test(input.trim())) {
        return `${input.trim()}_${integerType[1]}`;
    }

    return input;
}
