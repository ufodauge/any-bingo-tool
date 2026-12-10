import { posix } from "node:path";

// Windows の `\` を `/` に揃え、先頭の `./` と末尾の `/` を落とす
export const normalizePath = (path: string): string =>
  path
    .replaceAll("\\", "/")
    .replace(/^(\.\/)+/, "")
    .replace(/\/+$/, "");

export interface DirectoryMatch {
  // 一致したディレクトリ (正規化済み)
  directory: string;
  // そのディレクトリを根としたファイルの相対パス (例: "useFoo.ts", "sub/useBar.ts")
  pathInDirectory: string;
}

/**
 * filename が directories のどれかの配下なら、その情報を返す。
 * filename は絶対パスでも相対パスでもよい。
 * パス区切り単位で比較するので `src/core/effectsXxx` は `src/core/effects` に一致しない。
 */
export const matchDirectory = (
  filename: string,
  cwd: string | undefined,
  directories: readonly string[],
): DirectoryMatch | undefined => {
  let file = normalizePath(filename);
  const root = cwd ? normalizePath(cwd) : "";
  // cwd 配下なら相対パスにして、絶対パス側の偶然の一致 (親ディレクトリ名など) を避ける
  if (root && file.toLowerCase().startsWith(`${root.toLowerCase()}/`)) {
    file = file.slice(root.length + 1);
  }
  const haystack = `/${file}`;
  for (const raw of directories) {
    const directory = normalizePath(raw);
    if (!directory) continue;
    const marker = `/${directory}/`;
    const index = haystack.indexOf(marker);
    if (index !== -1) {
      return { directory, pathInDirectory: haystack.slice(index + marker.length) };
    }
  }
  return undefined;
};

/**
 * ディレクトリ内のファイルから見た相対 import が、同じディレクトリの内側を指すか。
 * `./x` や `./sub/x` は内側、`../x` は外側。
 */
export const isRelativeImportInside = (source: string, pathInDirectory: string): boolean => {
  if (!source.startsWith(".")) return false;
  const resolved = posix.join(posix.dirname(pathInDirectory), source);
  return resolved !== ".." && !resolved.startsWith("../");
};
