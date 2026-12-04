import { useCallback, useEffect, useMemo, useState, type DependencyList } from 'react';
import type { IdleRunner, TaskPriority } from '@idle-runner/core';

import { useResolvedRunner } from './context';
import { isAbortError, useLatest } from './internal';

export type IdleValueStatus = 'idle' | 'pending' | 'success' | 'error';

export type IdleValueState<T, Keep extends boolean = false> =
    | { status: 'idle'; value: undefined; error: undefined }
    | { status: 'pending'; value: Keep extends true ? T | undefined : undefined; error: undefined }
    | { status: 'success'; value: T; error: undefined }
    | { status: 'error'; value: undefined; error: unknown };

export type UseIdleValueResult<T, Keep extends boolean = false> = IdleValueState<T, Keep> & {
    refresh: () => void;
};

export interface UseIdleValueOptions<Keep extends boolean = boolean> {
    runner?: IdleRunner;
    timeout?: number;
    enabled?: boolean;
    priority?: TaskPriority;
    key?: PropertyKey;
    keepPreviousValue?: Keep;
}

type AnyState<T> = IdleValueState<T, boolean>;

const IDLE_STATE = { status: 'idle', value: undefined, error: undefined } as const;
const PENDING_STATE = { status: 'pending', value: undefined, error: undefined } as const;

function pendingAfter<T>(previous: AnyState<T>, keep: boolean): AnyState<T> {
    if (previous.status === 'pending' && (keep || previous.value === undefined)) return previous;
    if (!keep || previous.status !== 'success') return PENDING_STATE;

    return { status: 'pending', value: previous.value, error: undefined };
}

function sameInputs(left: readonly unknown[], right: readonly unknown[]): boolean {
    return (
        left.length === right.length && left.every((item, index) => Object.is(item, right[index]))
    );
}

/**
 * Computes a value off the critical path and reports it as state.
 *
 * ```tsx
 * const { status, value } = useIdleValue(() => buildSearchIndex(products), [products]);
 * ```
 *
 * A deps change goes back to `pending` and abandons the in-flight computation — the
 * result of a superseded run is never written to state. With `keepPreviousValue`, the
 * last successful value stays in `value` while the next one is computed.
 */
export function useIdleValue<T, Keep extends boolean = false>(
    compute: () => T,
    deps: DependencyList,
    options: UseIdleValueOptions<Keep> = {}
): UseIdleValueResult<T, Keep> {
    const {
        runner: explicitRunner,
        timeout,
        enabled = true,
        priority,
        key,
        keepPreviousValue = false,
    } = options;
    const runner = useResolvedRunner(explicitRunner);
    const computeRef = useLatest(compute);
    const [nonce, setNonce] = useState(0);
    const [state, setState] = useState<AnyState<T>>(enabled ? PENDING_STATE : IDLE_STATE);
    const inputs: unknown[] = [runner, enabled, timeout, priority, key, nonce, ...deps];
    const [lastInputs, setLastInputs] = useState(inputs);

    if (!sameInputs(lastInputs, inputs)) {
        setLastInputs(inputs);
        setState(previous => (enabled ? pendingAfter(previous, keepPreviousValue) : IDLE_STATE));
    }

    useEffect(() => {
        if (!enabled) {
            setState(IDLE_STATE);

            return;
        }

        setState(previous => pendingAfter(previous, keepPreviousValue));
        const controller = new AbortController();

        runner
            .push(() => computeRef.current(), { signal: controller.signal, timeout, priority, key })
            .then(
                value => {
                    if (!controller.signal.aborted) {
                        setState({ status: 'success', value, error: undefined });
                    }
                },
                error => {
                    if (isAbortError(error) || controller.signal.aborted) return;

                    setState({ status: 'error', value: undefined, error });
                }
            );

        return () => controller.abort();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [runner, enabled, timeout, priority, key, nonce, ...deps]);

    const refresh = useCallback(() => setNonce(current => current + 1), []);

    return useMemo(() => ({ ...state, refresh }) as UseIdleValueResult<T, Keep>, [state, refresh]);
}
