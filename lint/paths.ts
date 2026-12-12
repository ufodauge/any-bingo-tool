import { posix } from "node:path";

/**
 * @example "./src/core/"
 * @example ".//a"
 * @example "././x"
 */
const LEADING_CURRENT_DIRECTORY = /^(\.\/)+/;

/**
 * @example "src/core/"
 * @example "a//"
 * @example "x/"
 */
const TRAILING_SLASHES = /\/+$/;

/** @example normalizePath(".\\src\\core\\") // => "src/core" */
const normalizePath = (path: string): string =>
  path.replaceAll("\\", "/").replace(LEADING_CURRENT_DIRECTORY, "").replace(TRAILING_SLASHES, "");

export interface DirectoryMatch {
  directory: string;
  pathInDirectory: string;
}

const relativeToRoot = (file: string, root: string): string =>
  root && file.toLowerCase().startsWith(`${root.toLowerCase()}/`)
    ? file.slice(root.length + 1)
    : file;

/**
 * @example matchDirectory("/repo/src/core/effects/sub/useBar.ts", "/repo", ["src/core/effects"]) // => { directory: "src/core/effects", pathInDirectory: "sub/useBar.ts" }
 * @example matchDirectory("src/core/effectsXxx/useFoo.ts", undefined, ["src/core/effects"]) // => undefined
 */
export const matchDirectory = (
  filename: string,
  cwd: string | undefined,
  directories: readonly string[],
): DirectoryMatch | undefined => {
  const file = relativeToRoot(normalizePath(filename), cwd ? normalizePath(cwd) : "");
  const haystack = `/${file}`;
  return directories
    .map(normalizePath)
    .filter((directory) => directory !== "")
    .map((directory): DirectoryMatch | undefined => {
      const marker = `/${directory}/`;
      const index = haystack.indexOf(marker);
      return index === -1
        ? undefined
        : { directory, pathInDirectory: haystack.slice(index + marker.length) };
    })
    .find((match) => match !== undefined);
};

/**
 * @example isRelativeImportInside("./x", "useFoo.ts") // => true
 * @example isRelativeImportInside("../x", "sub/useBar.ts") // => true
 * @example isRelativeImportInside("../x", "useFoo.ts") // => false
 */
export const isRelativeImportInside = (source: string, pathInDirectory: string): boolean => {
  if (!source.startsWith(".")) return false;
  const resolved = posix.join(posix.dirname(pathInDirectory), source);
  return resolved !== ".." && !resolved.startsWith("../");
};

/**
 * @example isAliasedImportInside("#/core/effects/x.ts", { "#/": "src/" }, "src/core/effects") // => true
 * @example isAliasedImportInside("#/core/state/x.ts", { "#/": "src/" }, "src/core/effects") // => false
 * @example isAliasedImportInside("jotai", { "#/": "src/" }, "src/core/effects") // => false
 */
export const isAliasedImportInside = (
  source: string,
  aliases: Readonly<Record<string, string>>,
  directory: string,
): boolean =>
  Object.entries(aliases).some(
    ([alias, target]) =>
      source.startsWith(alias) &&
      posix
        .normalize(`${normalizePath(target)}/${source.slice(alias.length)}`)
        .startsWith(`${normalizePath(directory)}/`),
  );
