// Scriptable 스크립트를 가짜 Scriptable 환경에서 돌려, 크기별로 오류 없이 위젯을 만드는지 확인한다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildMarket } from "./quotes.mjs";

const sample = {
  at: "2026-12-17T05:30:00Z",
  kr: buildMarket("kr", [{ id: "005930.KS", name: "삼성전자" }, { id: "000660.KS", name: "SK하이닉스" }], {
    "^KS11": { p: 2648.37, prev: 2621.15 }, "005930.KS": { p: 72400, prev: 71800, vol: 18500000 }, "000660.KS": { p: 198500, prev: 201000, vol: 4200000 },
  }),
  us: buildMarket("us", [{ id: "NVDA", name: "엔비디아" }], { "^IXIC": { p: 19842.6, prev: 20105.3 }, NVDA: { p: 178.42, prev: 181.9, vol: 2.1e8 } }),
};

function mocks(family, param, data, nowIso, yahoo = null) {
  const texts = [];
  class Stack {
    constructor() { this.children = []; }
    addStack() { const s = new Stack(); this.children.push(s); return s; }
    addText(s) { texts.push(s); const t = { text: s, rightAlignText() {} }; this.children.push(t); return t; }
    addImage(img) { const i = { applyFillingContentMode() {}, centerAlignImage() {} }; this.children.push(i); return i; }
    addSpacer() {} layoutHorizontally() {} layoutVertically() {} centerAlignContent() {} setPadding() {}
  }
  class ListWidget extends Stack { async presentLarge() {} }
  class Request {
    constructor(url) { this.url = url; }
    async loadJSON() {
      if (this.url.includes("query1.finance.yahoo.com")) {
        if (!yahoo) throw new Error("yahoo offline");
        const id = decodeURIComponent(this.url.split("/chart/")[1].split("?")[0]);
        if (!yahoo[id]) throw new Error("no quote");
        const [p, prev, vol] = yahoo[id];
        return { chart: { result: [{ meta: { regularMarketPrice: p, chartPreviousClose: prev, regularMarketVolume: vol } }] } };
      }
      if (data === null) throw new Error("offline");
      return structuredClone(data); // 실제처럼 실행마다 새로 받은 데이터
    }
    async loadImage() { return { url: this.url }; }
  }
  const g = {
    ListWidget, Request, Color: class { constructor(h, a) { this.h = h; this.a = a; } }, Size: class { constructor(w, h) { this.w = w; this.h = h; } },
    Font: { boldSystemFont: n => n, semiboldSystemFont: n => n, systemFont: n => n },
    args: { widgetParameter: param }, config: { widgetFamily: family, runsInWidget: true },
    Script: { setWidget(w) { g.out = w; }, complete() {} },
    Date: nowIso ? class extends Date { constructor(...a) { super(...(a.length ? a : [nowIso])); } static now() { return Date.parse(nowIso); } } : Date,
  };
  return { g, texts };
}

async function run(family, param, data = sample, nowIso = "2026-12-17T02:00:00Z", yahoo = null) {
  const src = await readFile(new URL("../scriptable/top5-widget.js", import.meta.url), "utf8");
  const { g, texts } = mocks(family, param, data, nowIso, yahoo);
  const fn = new (Object.getPrototypeOf(async function () {}).constructor)(...Object.keys(g), src);
  await fn(...Object.values(g));
  return { widget: g.out, texts };
}

for (const family of ["small", "medium", "large", "extraLarge"]) {
  test(`builds a ${family} widget for Korea`, async () => {
    const { widget, texts } = await run(family, "");
    assert.ok(widget);
    assert.ok(texts.some(t => t.includes("삼성전자")));
  });
}

test("the parameter us shows the US list", async () => {
  const { texts } = await run("large", "us");
  assert.ok(texts.some(t => t.includes("미국 거래량 Top 5")));
  assert.ok(texts.some(t => t.includes("엔비디아")));
});

test("no data shows a calm message, not a crash", async () => {
  const { texts } = await run("medium", "", null);
  assert.ok(texts.includes("시세를 받지 못했어요"));
});

// 시간 따라 자동: 한국장(평일 한국 시간 9:00~15:30)에는 한국, 그 밖에는 미국
const title = async (param, nowIso) => (await run("medium", param, sample, nowIso)).texts.find(t => t.includes("거래량 Top 5"));

test("auto shows Korea during Korean market hours (Thu 11:00 KST)", async () => {
  assert.equal(await title("", "2026-12-17T02:00:00Z"), "한국 거래량 Top 5");
});

test("auto shows the US after the Korean close (Thu 19:00 KST)", async () => {
  assert.equal(await title("", "2026-12-17T10:00:00Z"), "미국 거래량 Top 5");
});

test("auto shows the US before the Korean open (Thu 08:59 KST)", async () => {
  assert.equal(await title("auto", "2026-12-16T23:59:00Z"), "미국 거래량 Top 5");
});

test("auto shows the US on a Saturday at 11:00 KST", async () => {
  assert.equal(await title("", "2026-12-19T02:00:00Z"), "미국 거래량 Top 5");
});

test("kr keeps Korea fixed outside market hours", async () => {
  assert.equal(await title("kr", "2026-12-17T10:00:00Z"), "한국 거래량 Top 5");
});

// 큰 위젯도 시간 따라 한 시장만, 맨 아래에 업데이트 주기
test("large with an empty parameter after the Korean close shows only the US", async () => {
  const { texts } = await run("large", "", sample, "2026-12-17T10:00:00Z");
  assert.ok(texts.some(t => t.includes("미국 거래량 Top 5")));
  assert.ok(!texts.includes("삼성전자"));
});

test("medium and large show how often the data updates", async () => {
  for (const family of ["medium", "large"]) {
    const { texts } = await run(family, "");
    assert.ok(texts.includes("약 15분마다 업데이트"), family);
  }
});

test("large with us shows only the US", async () => {
  const { texts } = await run("large", "us", sample, "2026-12-17T02:00:00Z");
  assert.ok(!texts.includes("삼성전자"));
  assert.ok(texts.includes("엔비디아"));
});

test("medium with an empty parameter still follows the market hours", async () => {
  const { texts } = await run("medium", "", sample, "2026-12-17T10:00:00Z");
  assert.ok(texts.some(t => t.includes("미국 거래량 Top 5")));
  assert.ok(!texts.includes("삼성전자"));
});

test("large shows Dororong's word of the day", async () => {
  const { texts } = await run("large", "kr");
  assert.ok(texts.includes("오늘의 한마디"));
  assert.ok(texts.includes(sample.kr.comment.text));
});


// 현재가는 Yahoo에서 직접 받는다 (GitHub 예약 실행이 늦거나 빠져도 최신 가격)
test("large uses live Yahoo prices and recomputes change, sticker and word", async () => {
  const yahoo = { "^KS11": [2700, 2600, 0], "005930.KS": [75000, 71800, 20000000], "000660.KS": [190000, 201000, 5000000] };
  const { texts } = await run("large", "kr", sample, "2026-12-17T02:00:00Z", yahoo);
  assert.ok(texts.includes("75,000원"), "live price");
  assert.ok(texts.includes("+4.46%"), "live change");
  assert.ok(texts.includes("190,000원"));
  assert.ok(texts.includes("-5.47%"));
  assert.ok(texts.includes("2,000만주") || texts.some(t => t.includes("2,000만주")), "live volume");
  assert.ok(texts.includes("오늘은 인생역전 각? 그래도 익절은 잊지 말기!"), "word from live index +3.85%");
});

test("when Yahoo fails the widget falls back to the file values", async () => {
  const { texts } = await run("large", "kr", sample, "2026-12-17T02:00:00Z", null);
  assert.ok(texts.includes("72,400원"));
  assert.ok(texts.includes(sample.kr.comment.text));
});

test("the script's stickers and words match scripts/quotes.mjs", async () => {
  const src = await readFile(new URL("../scriptable/top5-widget.js", import.meta.url), "utf8");
  const q = await readFile(new URL("./quotes.mjs", import.meta.url), "utf8");
  const pick = (t, re) => [...t.matchAll(re)].map(m => m.slice(1).join("|"));
  const moods = /\{ min: ([^,]+), file: "([^"]+)", say: "([^"]+)" \}/g, words = /\{ min: ([^,]+), file: "([^"]+)", text: "([^"]+)" \}/g;
  assert.deepEqual(pick(src, moods), pick(q, moods));
  assert.deepEqual(pick(src, words), pick(q, words));
  assert.equal(pick(q, words).length, 7);
});
