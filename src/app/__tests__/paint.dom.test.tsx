// @vitest-environment jsdom
import { test } from "vite-plus/test";

import { openApp, stubBrowserBetweenTests } from "#/app/__tests__/domSupport.tsx";

stubBrowserBetweenTests();

test("probe", () => {
  const app = openApp();
  const labels = (r: ParentNode) =>
    Array.from(
      r.querySelectorAll("[aria-label]"),
      (e) => `${e.tagName}:${e.getAttribute("aria-label")}:${e.getAttribute("aria-pressed")}`,
    );
  console.log(labels(document.body).join("\n"));
  console.log(app.tile(0, 0).outerHTML.slice(0, 800));
});
