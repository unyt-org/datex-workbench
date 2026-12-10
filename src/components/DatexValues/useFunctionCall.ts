import { computed, inject, nextTick, onScopeDispose, ref, shallowRef, watch, type InjectionKey } from 'vue';
import { Datex } from '@/lib/runtime';
import { formatArgumentInput } from './formatArgumentInput';
import { useI18n } from 'vue-i18n';

export const functionStateRegistryKey: InjectionKey<Set<symbol>> = Symbol('functionStateRegistry');

type FunctionCallOptions = {
    value: () => unknown;
    source: () => string;
    isFunction: (value: unknown) => boolean;
    collapseValue: (value: unknown) => unknown;
    methodParentInstance: () => unknown;
};

type ArgumentSnapshot = {
    inputs: string[];
    values: unknown[];
    errors: (string | undefined)[];
};

type FunctionCallResult = ArgumentSnapshot & (
    | { type: 'value'; value: unknown }
    | { type: 'error'; error: unknown }
);

/**
 * Extracts basic named parameters from the DATEX function signature,
 * omits self parameter
 *  */
function parseFunctionSignature(source: string) {
    const match = /^(?:function|procedure)\s+(?:[^\s(]+\s*)?\(([^()[\]{}]*)\)/.exec(source);
    if (!match || !match[1]!.trim()) return null;
    const parameters = match[1]!.split(',').map(parameter => {
        const parts = /^(\s*([\w$]+)\s*:\s*)(\S(?:[\s\S]*?\S)?)(\s*)$/.exec(parameter);
        return parts ? {
            leading: parts[1]!,
            name: parts[2]!,
            type: parts[3]!,
            trailing: parts[4]!,
        } : null;
    });
    if (parameters.some(parameter => parameter === null)) return null;
    const editableParameters = parameters.filter(parameter => parameter !== null);
    if (editableParameters[0]?.name === 'self') {
        editableParameters.shift();
        if (editableParameters[0]) {
            editableParameters[0].leading = editableParameters[0].leading.trimStart();
        }
    }
    return {
        prefix: source.slice(0, source.indexOf('(') + 1),
        parameters: editableParameters,
        suffix: source.slice(match[0].length - 1),
    };
}

/**
 * Manages editable DATEX function params and call results.
 */
export function useFunctionCall(options: FunctionCallOptions) {
    const { t } = useI18n();
    const functionSignature = computed(() =>
        options.isFunction(options.value()) ? parseFunctionSignature(options.source()) : null,
    );
    const callArgs = shallowRef<unknown[]>([]);
    const argumentInputs = ref<string[]>([]);
    const hasArgumentInputs = computed(() => argumentInputs.value.some(input => input.length > 0));
    const argumentExpressions = computed(() => argumentInputs.value.map((input, index) =>
        formatArgumentInput(input, functionSignature.value?.parameters[index]?.type ?? ''),
    ));
    const argumentErrors = ref<(string | undefined)[]>([]);
    const editingArguments = ref<boolean[]>([]);
    const argumentElements: (HTMLInputElement | undefined)[] = [];
    const callResults = shallowRef<FunctionCallResult[]>([]);
    const currentShownCallResultIndex = ref(-1);
    const currentShownCallResult = computed(() => callResults.value[currentShownCallResultIndex.value]);
    const isCallingFunction = ref(false);
    const stateRegistry = inject(functionStateRegistryKey, undefined);
    if (stateRegistry) {
        const stateId = Symbol('functionState');
        watch(
            () => hasArgumentInputs.value || callResults.value.length > 0,
            hasState => {
                if (hasState) stateRegistry.add(stateId);
                else stateRegistry.delete(stateId);
            },
            { immediate: true },
        );
        onScopeDispose(() => stateRegistry.delete(stateId));
    }

    function setArgumentElement(index: number, element: unknown) {
        argumentElements[index] = element instanceof HTMLInputElement ? element : undefined;
    }

    /**
     * Opens a fn param editor and focuses it
     */
    async function editArgument(index: number) {
        editingArguments.value[index] = true;
        await nextTick();
        argumentElements[index]?.focus();
    }

    function finishEditingArgument(index: number) {
        editingArguments.value[index] = false;
    }

    function resetArguments() {
        callArgs.value = [];
        argumentInputs.value = [];
        argumentErrors.value = [];
        editingArguments.value = [];
    }

    watch(options.value, resetArguments);

    /** Evaluates a wrapped input expression, retaining failures for validation feedback. */
    function updateArgument(index: number, event: Event) {
        if (!(event.target instanceof HTMLInputElement)) return;
        const source = event.target.value;
        argumentInputs.value[index] = source;
        const args = [...callArgs.value];
        try {
            if (!source.trim()) throw new Error(t('datexValue.enterExpression'));
            args[index] = Datex.executeSync(argumentExpressions.value[index]!);
            argumentErrors.value[index] = undefined;
        } catch (error) {
            args[index] = undefined;
            argumentErrors.value[index] = error instanceof Error ? error.message : String(error);
        }
        callArgs.value = args;
    }

    async function handleFunctionCall(fn: unknown) {
        if (!options.isFunction(fn)) throw new Error('Value is not a function');
        const missingArgument = functionSignature.value?.parameters.findIndex((_parameter, index) =>
            !argumentInputs.value[index]?.trim() || argumentErrors.value[index] !== undefined,
        ) ?? -1;
        if (missingArgument !== -1) {
            await editArgument(missingArgument);
            return;
        }
        let func = options.collapseValue(fn) as (...args: unknown[]) => unknown;
        const parent = options.methodParentInstance();
        if (parent) func = func.bind(parent);

        const argumentsSnapshot: ArgumentSnapshot = {
            inputs: [...argumentInputs.value],
            values: [...callArgs.value],
            errors: [...argumentErrors.value],
        };
        isCallingFunction.value = true;
        try {
            const result = await func(...argumentsSnapshot.values);
            console.log('Function call result:', result);
            callResults.value = [...callResults.value, { type: 'value', value: result, ...argumentsSnapshot }];
        } catch (error) {
            console.error('Function call error:', error);
            callResults.value = [...callResults.value, { type: 'error', error, ...argumentsSnapshot }];
        }
        if (currentShownCallResultIndex.value === callResults.value.length - 2) {
            currentShownCallResultIndex.value = callResults.value.length - 1;
        }
        isCallingFunction.value = false;
    }

    function showCallResult(index: number) {
        const result = callResults.value[index];
        if (!result || index === currentShownCallResultIndex.value) return;
        currentShownCallResultIndex.value = index;
        argumentInputs.value = [...result.inputs];
        callArgs.value = [...result.values];
        argumentErrors.value = [...result.errors];
    }

    function resetFunctionResults() {
        callResults.value = [];
        currentShownCallResultIndex.value = -1;
    }

    return {
        functionSignature,
        callArgs,
        argumentInputs,
        hasArgumentInputs,
        resetArguments,
        argumentExpressions,
        argumentErrors,
        editingArguments,
        setArgumentElement,
        editArgument,
        finishEditingArgument,
        updateArgument,
        callResults,
        currentShownCallResultIndex,
        currentShownCallResult,
        showCallResult,
        isCallingFunction,
        handleFunctionCall,
        resetFunctionResults,
    };
}
