import { Endpoint } from '@unyt/datex/lib';
import { computed, effectScope, shallowReactive, shallowRef, watch } from 'vue';
import { Datex } from '../runtime.ts';
import type { Inspector } from '@unyt/datex';
import { useEndpointConnectionStatus } from '../composables/use-endpoint-connection-status.ts';

/**
 * A map of connected inspector instances keyed by their corresponding endpoints.
 */
export const connectedInspectorInstances = shallowReactive(new Map<Endpoint, Inspector>());
/**
 * A set of endpoints that are available for creating new inspector instances.
 */
export const availableInspectorEndpoints = shallowReactive(new Set<Endpoint>());

export const activeEndpoint = shallowRef<Endpoint | null>(null);
export const activeInspector = computed(
    () => connectedInspectorInstances.get(activeEndpoint.value!) ?? null,
);

const inspectorConnections = new Map<
    Endpoint,
    { promise: Promise<boolean>; state: { cancelled: boolean } }
>();

effectScope(true).run(() => {
    const { isConnected, pollCount } = useEndpointConnectionStatus(activeEndpoint);
    watch([activeEndpoint, isConnected, pollCount], ([endpoint, connected]) => {
        if (endpoint && connected && !connectedInspectorInstances.has(endpoint)) {
            connectInspector(endpoint, false);
        }
    });
});

restoreInspectorEndpoints();

function storeInspectorEndpoints() {
    // store both connected and available endpoints, skip @@local
    const allEndpoint = Array.from(
        [...connectedInspectorInstances.keys(), ...availableInspectorEndpoints].map((e) =>
            e.toString(),
        ),
    ).filter((e) => e !== '@@local');
    localStorage.setItem('inspectorEndpoints', JSON.stringify(allEndpoint));
}
async function restoreInspectorEndpoints() {
    // restore list of available inspector endpoints from localStorage
    const availableEndpoints = JSON.parse(localStorage.getItem('inspectorEndpoints') || '[]');
    availableEndpoints.forEach((endpoint: string) =>
        availableInspectorEndpoints.add(Endpoint.get(endpoint)),
    );

    const connectedEndpoints = new Set([Endpoint.get('@@local')]);

    // restore active endpoint if not already set
    const storedActiveEndpointObj = Endpoint.get(
        localStorage.getItem('activeEndpoint') ?? '@@local',
    );
    if (activeEndpoint.value !== storedActiveEndpointObj) {
        setActiveEndpoint(storedActiveEndpointObj, false);
    }
    connectedEndpoints.add(storedActiveEndpointObj);

    await Promise.all(
        Array.from(connectedEndpoints).map((endpoint) => connectInspector(endpoint, false)),
    );
}

/**
 * Connects to the inspector for the given endpoint.
 * If setActive is true, sets the endpoint as active upon successful connection.
 * @param endpoint
 * @param setActive
 * @returns
 */
export async function connectInspector(
    endpoint: Endpoint | string,
    setActive = true,
): Promise<boolean> {
    const endpointObj = typeof endpoint === 'string' ? Endpoint.get(endpoint) : endpoint;
    let connection = inspectorConnections.get(endpointObj);
    if (!connection) {
        const state = { cancelled: false };
        connection = { promise: createInspector(endpointObj, state), state };
        const currentConnection = connection;
        inspectorConnections.set(endpointObj, connection);
        void connection.promise.finally(() => {
            if (inspectorConnections.get(endpointObj) === currentConnection) {
                inspectorConnections.delete(endpointObj);
            }
        });
    }

    const connected = await connection.promise;
    if (connection.state.cancelled) return false;
    if (connected && setActive) {
        await setActiveEndpoint(endpointObj, false);
    }
    return connected;
}

/**
 * Creates an inspector for the given endpoint and updates the connected and available inspector maps.
 * Returns true if the inspector could be created, false otherwise.
 * @param endpoint
 * @returns
 */
async function createInspector(
    endpoint: Endpoint,
    connection: { cancelled: boolean },
): Promise<boolean> {
    try {
        const inspector = await Datex.createInspector(endpoint, endpoint.toString());
        if (connection.cancelled) {
            return false;
        }
        connectedInspectorInstances.set(endpoint, inspector);
        availableInspectorEndpoints.delete(endpoint);
        storeInspectorEndpoints();
        return true;
    } catch (error) {
        console.error('Failed to create inspector for endpoint', endpoint.toString(), error);
        return false;
    }
}

/**
 * Sets the active endpoint and attempts to connect its inspector if needed.
 * An unavailable endpoint remains selected and is retried when it is reachable.
 * @param endpoint
 * @returns
 */
export async function setActiveEndpoint(
    endpoint: Endpoint,
    connectInspectorIfNeeded = true,
): Promise<boolean> {
    activeEndpoint.value = endpoint;
    localStorage.setItem('activeEndpoint', activeEndpoint.value.toString());

    // ensure the endpoint inspector is connected and in the connectedInspectorInstances map
    if (!connectedInspectorInstances.has(endpoint) && connectInspectorIfNeeded) {
        return await connectInspector(endpoint, false);
    }
    return true;
}

export function removeEndpoint(endpoint: Endpoint | string) {
    const endpointObj = typeof endpoint === 'string' ? Endpoint.get(endpoint) : endpoint;
    if (
        endpointObj.toString() === '@@local' ||
        activeEndpoint.value?.toString() === endpointObj.toString()
    ) {
        return;
    }
    const connection = inspectorConnections.get(endpointObj);
    if (connection) connection.state.cancelled = true;
    inspectorConnections.delete(endpointObj);
    connectedInspectorInstances.delete(endpointObj);
    availableInspectorEndpoints.delete(endpointObj);
    storeInspectorEndpoints();
}
