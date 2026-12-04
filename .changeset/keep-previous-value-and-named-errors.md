---
'@idle-runner/react': minor
---

- New `keepPreviousValue` option for `useIdleValue`: the last successful `value` stays in place while the next one is computed, with `status` still `'pending'`. A failure is never carried over. The `pending` branch of `IdleValueState` only widens `value` to `T | undefined` when `keepPreviousValue: true` is passed.
- A task failure without `onError` in `useIdleTask`, `useIdleEffect` and `useIdleChunkedTask` is now rethrown as a new `Error` that names the hook and the original error, with what the task threw as its `cause`. Global error handlers that matched on the original error's identity or class should read `error.cause`.
