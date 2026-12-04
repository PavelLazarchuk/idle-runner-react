import { describe, expectTypeOf, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useIdleValue } from '../src/index';
import { createTestRunner, withRunner } from './harness';

describe('useIdleValue types', () => {
    it('keeps pending.value undefined unless keepPreviousValue is true', () => {
        const { runner } = createTestRunner();
        const { result: plain } = renderHook(() => useIdleValue(() => 1, []), {
            wrapper: withRunner(runner),
        });
        const { result: kept } = renderHook(
            () => useIdleValue(() => 1, [], { keepPreviousValue: true }),
            { wrapper: withRunner(runner) }
        );

        const a = plain.current;
        const b = kept.current;

        if (a.status === 'pending') expectTypeOf(a.value).toEqualTypeOf<undefined>();
        if (b.status === 'pending') expectTypeOf(b.value).toEqualTypeOf<number | undefined>();
    });
});
