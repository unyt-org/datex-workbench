import { Tagged } from "@unyt/datex/lib";
import { Datex } from "./runtime";

export function formatValue(value: unknown) {
    try {
        return Datex.valueToString(value, {
            formatting_options: {
                mode: new Tagged('Pretty', {
                    indent: 4,
                    indent_type: new Tagged('Spaces'),
                    always_use_newlines: true,
                }),
                json_compat: false,
                colorized: false,
            },
            resolve_slots: false,
        });
    } catch (error) {
        console.error('Failed to format value', error);
        return '?';
    }
}
