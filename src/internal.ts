import { useEffect, useRef } from 'react';

declare const process: { env?: { NODE_ENV?: string } } | undefined;

export function devWarn(message: string): void {
    const isDev = typeof process === 'undefined' || process?.env?.NODE_ENV !== 'production';

    if (isDev && typeof console !== 'undefined') {
        console.warn(`idle-runner/react: ${message}`);
    }
}

export function isAbortError(error: unknown): boolean {
    return (error as { name?: unknown } | null)?.name === 'AbortError';
}

export function useLatest<T>(value: T): { readonly current: T } {
    const ref = useRef(value);

    useEffect(() => {
        ref.current = value;
    });

    return ref;
}

function describeError(error: unknown): string {
    try {
        return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    } catch {
        return Object.prototype.toString.call(error);
    }
}

export function reportTaskError(
    error: unknown,
    onError: ((error: unknown) => void) | undefined,
    hook: string
): void {
    if (isAbortError(error)) return;

    if (onError) {
        onError(error);

        return;
    }

    const detail = describeError(error);
    const wrapped = new Error(
        `idle-runner/react: ${hook} task failed and no onError was given: ${detail}`
    ) as Error & { cause?: unknown };

    wrapped.cause = error;

    queueMicrotask(() => {
        throw wrapped;
    });
}
