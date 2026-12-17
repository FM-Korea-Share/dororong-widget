import { test } from "node:test";
import assert from "node:assert/strict";
import { rankTop, readQuote } from "./top5.mjs";

test("rankTop picks the n highest volumes, highest first", () => {
  const quotes = [
    { id: "A", name: "가", vol: 100 },
    { id: "B", name: "나", vol: 900 },
    { id: "C", name: "다", vol: 500 },
    { id: "D", name: "라", vol: 0 },
  ];
  assert.deepEqual(rankTop(quotes, 2).map(q => q.id), ["B", "C"]);
});

test("rankTop drops missing and zero volumes", () => {
  const quotes = [{ id: "A", vol: 0 }, { id: "B", vol: null }, { id: "C", vol: 7 }];
  assert.deepEqual(rankTop(quotes, 5).map(q => q.id), ["C"]);
});

test("readQuote takes the volume from a Yahoo chart reply", () => {
  const reply = { chart: { result: [{ meta: { regularMarketVolume: 1234, regularMarketPrice: 10 } }] } };
  assert.equal(readQuote(reply), 1234);
});

test("readQuote gives null for an empty reply", () => {
  assert.equal(readQuote({ chart: { result: null } }), null);
});
