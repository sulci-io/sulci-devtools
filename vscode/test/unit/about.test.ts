import * as assert from "node:assert/strict";
import { aboutText } from "../../src/about";

describe("aboutText", () => {
  it("names the version and the editor", () => {
    const t = aboutText("0.0.1", "Devin Desktop");
    assert.match(t, /^Sulci Cache 0\.0\.1 \(preview\) in Devin Desktop\./);
  });
  it("makes no figure claim", () => {
    assert.doesNotMatch(aboutText("0.0.1", "Visual Studio Code"), /%|\$|×/);
  });
});
