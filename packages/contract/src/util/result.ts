export type Ok<T> = {
  ok: true;
  value: T;
  unwrapOr: <U>(or: U) => T;
  unwrapOrElse: <U>(fn: () => U) => T;
  and: <U, E extends Error>(result: Result<U, E>) => Result<U, E>;
};

export type Err<E extends Error> = {
  ok: false;
  error: E;
  unwrapOr: <U>(or: U) => U;
  unwrapOrElse: <U>(fn: () => U) => U;
  or: <U, F extends Error>(result: Result<U, F>) => Result<U, F>;
};

export type Result<T, E extends Error> = Ok<T> | Err<E>;

export const ok = <T>(value: T): Ok<T> => ({
  value,
  ok: true,
  unwrapOr: () => value,
  unwrapOrElse: () => value,
  and: <U, E extends Error>(_result: Result<U, E>) => _result,
});

export const err = <E extends Error>(error: E | string): Err<E> => ({
  error: typeof error === "string" ? (Error(error) as E) : error,
  ok: false,
  unwrapOr: <T>(or: T) => or,
  unwrapOrElse: <T>(fn: () => T) => fn(),
  or: <U, F extends Error>(result: Result<U, F>) => result,
});
