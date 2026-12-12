import { RuleTester } from "vite-plus/lint/plugins-dev";
import { describe, it } from "vite-plus/test";

import { noLayoutReads } from "#lint/no-layout-reads.ts";
import { noOffsetPositioning } from "#lint/no-offset-positioning.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  cwd: "/repo",
  languageOptions: { sourceType: "module", parserOptions: { lang: "tsx" } },
});

const filename = "/repo/src/features/Foo.tsx";

tester.run("no-offset-positioning", noOffsetPositioning as never, {
  valid: [
    { code: '<div className="grid place-self-end translate-x-2" />', filename },
    { code: '<div className="sticky top-0" />', filename },
    { code: '<div className="hover:top-0 sticky" />', filename },
    { code: '<div popover="auto" className="absolute m-0" />', filename },
    { code: '<div style={{ translate: "1px 2px", gridArea: "1 / 1" }} />', filename },
    { code: '<div style={{ position: "sticky", top: 0 }} />', filename },
    { code: '<div className="top" />', filename },
  ],
  invalid: [
    { code: '<div className="absolute" />', filename, errors: 1 },
    { code: '<div className="fixed inset-0" />', filename, errors: 2 },
    { code: '<div className="md:-top-1 hover:right-2" />', filename, errors: 2 },
    { code: '<div className="inset-x-0 inset-y-0 start-0 end-0" />', filename, errors: 4 },
    { code: "<div className={`flex ${a ? 'left-0' : ''}`} />", filename, errors: 1 },
    { code: '<div className={cond ? "bottom-1" : "p-1"} />', filename, errors: 1 },
    { code: '<div style={{ top: 0, left: "1px" }} />', filename, errors: 2 },
    { code: "<div style={{ insetInlineStart: 0 }} />", filename, errors: 1 },
    { code: '<div style={{ position: "absolute" }} />', filename, errors: 1 },
    { code: '<div style={{ position: "fixed" }} />', filename, errors: 1 },
  ],
});

tester.run("no-layout-reads", noLayoutReads as never, {
  valid: [
    { code: "el.focus(); const w = el.style.width;", filename },
    { code: "const o = { offsetWidth: 1 };", filename },
  ],
  invalid: [
    { code: "el.getBoundingClientRect();", filename, errors: 1 },
    { code: "const w = el.offsetWidth;", filename, errors: 1 },
    { code: "const h = el.clientHeight + el.scrollHeight;", filename, errors: 2 },
    { code: "getComputedStyle(el);", filename, errors: 1 },
    { code: 'el["offsetTop"];', filename, errors: 1 },
  ],
});
