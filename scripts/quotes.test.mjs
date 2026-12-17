import { test } from "node:test";
import assert from "node:assert/strict";
import { moodOf, buildItem, buildMarket } from "./quotes.mjs";

test("moodOf maps today's change to a sticker", () => {
  assert.equal(moodOf(2.5).file, "01-gazua");
  assert.equal(moodOf(1.2).file, "16-good-news");
  assert.equal(moodOf(0.5).file, "07-take-profit");
  assert.equal(moodOf(0).file, "18-watching");
  assert.equal(moodOf(-0.5).file, "03-hold");
  assert.equal(moodOf(-1.5).file, "06-average-down");
  assert.equal(moodOf(-4).file, "02-crash");
});

test("buildItem formats a Korean stock with won, sign, color and sticker url", () => {
  const it = buildItem({ id: "005930.KS", name: "삼성전자", rank: 1, cur: "KRW" }, { p: 72400, prev: 71800, vol: 18500000 });
  assert.equal(it.price, "72,400원");
  assert.equal(it.pct, 0.84);
  assert.equal(it.change, "+0.84%");
  assert.equal(it.color, "#FF5C6A");
  assert.equal(it.mood, "익절은 옳다");
  assert.match(it.sticker, /\/stickers\/07-take-profit\.png$/);
  assert.equal(it.volume, "1,850만주");
  assert.equal(it.line, "1위 삼성전자 72,400원 +0.84%");
});

test("buildItem formats a US stock in dollars and a fall in blue", () => {
  const it = buildItem({ id: "NVDA", name: "엔비디아", rank: 2, cur: "USD" }, { p: 178.42, prev: 181.9, vol: 210000000 });
  assert.equal(it.price, "$178.42");
  assert.equal(it.change, "-1.91%");
  assert.equal(it.color, "#5E9BFF");
  assert.equal(it.volume, "2.1억주");
});

test("buildMarket skips stocks with no quote and keeps the order", () => {
  const m = buildMarket("kr", [{ id: "A.KS", name: "가" }, { id: "B.KS", name: "나" }], {
    "^KS11": { p: 2648.37, prev: 2621.15 }, "B.KS": { p: 100, prev: 100, vol: 5 },
  });
  assert.equal(m.index.name, "코스피");
  assert.equal(m.index.price, "2,648.37");
  assert.deepEqual(m.stocks.map(s => [s.rank, s.name]), [[2, "나"]]);
});

test("buildMarket adds today's word from Dororong by the index change", () => {
  const m = buildMarket("kr", [], { "^KS11": { p: 100, prev: 97 } });
  assert.equal(m.comment.text, "오늘은 인생역전 각? 그래도 익절은 잊지 말기!");
  assert.match(m.comment.sticker, /\/stickers\/20-life-reversal\.png$/);
  const calm = buildMarket("us", [], { "^IXIC": { p: 100, prev: 100 } });
  assert.match(calm.comment.sticker, /09-ant-investor\.png$/);
  const down = buildMarket("us", [], { "^IXIC": { p: 95, prev: 100 } });
  assert.match(down.comment.sticker, /14-basement\.png$/);
});

test("buildMarket has no word when the index is missing", () => {
  assert.equal(buildMarket("kr", [], {}).comment, null);
});
