import type { ParsedSection } from '@unyt/speck';

export function getBlockReceivers(parsedBlock: ParsedSection[]): string[] {
    const routingHeader = parsedBlock.find((section) => section.name === 'Routing Header');
    if (!routingHeader) return [];

    return routingHeader.fields
        .filter((field) => field.name === 'Receivers' || field.name === 'Receivers with Keys')
        .map((field) => {
            const endpoint =
                'subFields' in field
                    ? field.subFields.find((subField) => subField.name === 'Endpoint')
                    : field;
            return endpoint && 'parsedValue' in endpoint
                ? endpoint.parsedValue?.toString() || ''
                : '';
        });
}
