useEffect と ref コールバック (関数形式の ref) はここにだけ置く。ここには外部システムとの同期を抽象化した汎用フックだけを置く。

- `useElementProperty`: 要素の DOM プロパティ (checkbox の indeterminate など) を値に合わせて設定する ref コールバックを返す。

アプリ全体で 1 つの処理 (テーマ反映・ショートカット・リソース読み込み) は、React の外で jotai の store を購読して行う。
