import type { Result } from "@any-bingo/contract/util/result.ts";

export const unwrapOk = <T, E extends Error>(result: Result<T, E>): T => {
  if (!result.ok) throw result.error;
  return result.value;
};

export const unwrapErr = <T, E extends Error>(result: Result<T, E>): E => {
  if (result.ok) throw new Error("Expected an error result");
  return result.error;
};
