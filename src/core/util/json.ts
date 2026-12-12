/**
 * @example parseJsonOrUndefined('{"a":1}') // => { a: 1 }
 * @example parseJsonOrUndefined("{") // => undefined
 */
export const parseJsonOrUndefined = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};
