import test from "node:test";
import assert from "node:assert/strict";
import { comparisonCellText } from "./comparisonCellText.js";

test("cleans inline Markdown markers from comparison cell values", () => {
  assert.equal(
    comparisonCellText("Starts at **$1,099** ( **$999 with education discount** )"),
    "Starts at $1,099 ( $999 with education discount )"
  );
  assert.equal(
    comparisonCellText("*Fanless* · ~~discontinued~~ · `M3`"),
    "Fanless · discontinued · M3"
  );
  assert.equal(comparisonCellText("model_name and foo_bar_baz"), "model_name and foo_bar_baz");
});
