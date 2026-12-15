import * as assert from "node:assert/strict";
import { SAVINGS_PREVIEW, tagLink, utmSource } from "../../src/links";

describe("links (conversion point 2, utm_ names)", () => {
  it("names each editor", () => {
    assert.equal(utmSource("Visual Studio Code"), "vscode");
    assert.equal(utmSource("Visual Studio Code - Insiders"), "vscode");
    assert.equal(utmSource("Grok Build"), "grok-build");
    assert.equal(utmSource("Cursor"), "grok-build");
    assert.equal(utmSource("Devin Desktop"), "devin-desktop");
    assert.equal(utmSource("Windsurf"), "devin-desktop");
    assert.equal(utmSource("Some Other Editor"), "other");
  });
  it("tags sulci.io and dashboard links, keeping what they had", () => {
    assert.equal(tagLink(SAVINGS_PREVIEW, "Grok Build"),
      "https://dashboard.sulci.io/savings-preview?utm_source=grok-build&utm_medium=extension");
    assert.equal(tagLink("https://sulci.io/book-demo?x=1#top", "Visual Studio Code"),
      "https://sulci.io/book-demo?x=1&utm_source=vscode&utm_medium=extension#top");
  });
  it("leaves every other host alone", () => {
    for (const u of ["https://github.com/sulci-io/sulci-oss#readme", "https://pypi.org/project/sulci/", "https://notsulci.io/x", "not a url"]) {
      assert.equal(tagLink(u, "Visual Studio Code"), u);
    }
  });
});
