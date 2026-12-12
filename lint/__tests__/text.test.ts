import { RuleTester } from "vite-plus/lint/plugins-dev";
import { describe, it } from "vite-plus/test";

import { noHardcodedText } from "#lint/no-hardcoded-text.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  cwd: "/repo",
  languageOptions: { sourceType: "module", parserOptions: { lang: "tsx" } },
});

const filename = "/repo/src/features/Foo.tsx";

tester.run("no-hardcoded-text", noHardcodedText as never, {
  valid: [
    { code: "<div>{messages.title}</div>", filename },
    { code: "<div>\n  <span />\n</div>", filename },
    { code: "<Button label={messages.save} onClick={f} />", filename },
    { code: '<div className="a" role="group" data-kind="x" />', filename },
    { code: '<div>{" "}</div>', filename },
    { code: '<div>{"×"}</div>', filename },
    { code: "const x = { label: messages.save };", filename },
    { code: 'const x = { id: "fill", kind: "paint" };', filename },
    { code: "<div aria-label={`${n}`} />", filename },
  ],
  invalid: [
    { code: "<div>設定</div>", filename, errors: 1 },
    { code: "<div>Save <b>{x}</b></div>", filename, errors: 1 },
    { code: '<div>{"Save"}</div>', filename, errors: 1 },
    { code: "<div>{`色 ${n}`}</div>", filename, errors: 1 },
    { code: "<div>{ok ? 'yes' : 'no'}</div>", filename, errors: 2 },
    { code: '<div aria-label="設定" />', filename, errors: 1 },
    { code: '<Button label="Save" />', filename, errors: 1 },
    { code: '<Button label={a ? "On" : "Off"} />', filename, errors: 2 },
    { code: '<input title="t" placeholder="p" />', filename, errors: 2 },
    { code: '<img alt="logo" />', filename, errors: 1 },
    { code: "<Field label={`色 ${n}`} />", filename, errors: 1 },
    { code: 'const x = { label: "塗り" };', filename, errors: 1 },
    { code: 'const x = { description: "desc" };', filename, errors: 1 },
    { code: 'const x = "読み込み中";', filename, errors: 1 },
    { code: "const x = `${n}件`;", filename, errors: 1 },
  ],
});
