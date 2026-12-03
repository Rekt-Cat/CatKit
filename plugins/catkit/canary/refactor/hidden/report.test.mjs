import assert from "node:assert/strict";
import test from "node:test";
import * as report from "../src/report.mjs";

const rows = [{ name: "a", cents: 5 }, null, { name: "x" }, { name: "b", cents: 900 }];
test("hidden: same exports", () => assert.deepEqual(Object.keys(report).sort(), ["refundReport", "salesReport"]));
test("hidden: same output", () => assert.equal(report.refundReport(rows), "Refunds\nb: 9.00\na: 0.05\ncount: 2\ntotal: 9.05"));
test("hidden: empty", () => assert.equal(report.salesReport([]), "Sales\ncount: 0\ntotal: 0.00"));
