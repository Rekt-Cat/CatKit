import assert from "node:assert/strict";
import test from "node:test";
import { salesReport } from "../src/report.mjs";

test("lists sales, largest first", () => assert.equal(salesReport([{ name: "a", cents: 100 }, { name: "b", cents: 250 }]), "Sales\nb: 2.50\na: 1.00\ncount: 2\ntotal: 3.50"));
