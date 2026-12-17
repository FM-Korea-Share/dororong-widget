// data/top5.json의 종목과 지수의 현재가·등락률·스티커를 site/quotes.json 하나로 만든다.
// 다른 위젯 앱(Scriptable, KWGT)은 이 파일만 읽으면 된다. 실행: node scripts/quotes.mjs
import { readFile, writeFile, mkdir, cp } from "node:fs/promises";
import { pathToFileURL } from "node:url";

export const SITE = "https://fm-korea-share.github.io/dororong-widget/";
const UP = "#FF5C6A", DOWN = "#5E9BFF", FLAT = "#9AA0AA";
export const MARKETS = {
  kr: { label: "한국", cur: "KRW", index: { id: "^KS11", name: "코스피" } },
  us: { label: "미국", cur: "USD", index: { id: "^IXIC", name: "나스닥" } },
};
const MOODS = [
  { min: 2, file: "01-gazua", say: "가즈아!!" }, { min: 1, file: "16-good-news", say: "호재 떴다!!" },
  { min: 0.3, file: "07-take-profit", say: "익절은 옳다" }, { min: -0.3, file: "18-watching", say: "관망" },
  { min: -1, file: "03-hold", say: "존버는 승리한다" }, { min: -2, file: "06-average-down", say: "물타기" },
  { min: -Infinity, file: "02-crash", say: "떡락" },
];
export const moodOf = pct => MOODS.find(m => pct >= m.min);

// 오늘의 한마디: 지수 등락률에 따라 도로롱이 한마디 (투자 조언이 아닌 재미용 문구)
const WORDS = [
  { min: 2, file: "20-life-reversal", text: "오늘은 인생역전 각? 그래도 익절은 잊지 말기!" },
  { min: 1, file: "12-rally-ritual", text: "떡상 기우제가 통했다! 오늘은 웃는 날" },
  { min: 0.3, file: "15-split-buy", text: "살금살금 오르는 날, 야금야금 분할매수 마인드" },
  { min: -0.3, file: "09-ant-investor", text: "잔잔한 하루, 개미는 오늘도 뚠뚠" },
  { min: -1, file: "10-no-impulse", text: "조금 흔들려도 뇌동매매 금지!" },
  { min: -2, file: "13-penthouse", text: "구조대 언제 와요... 오늘은 차트 덜 보기" },
  { min: -Infinity, file: "14-basement", text: "바닥인 줄 알았는데 지하실... 오늘은 쉬어 가요" },
];
const wordOf = pct => { const w = WORDS.find(x => pct >= x.min); return { text: w.text, sticker: SITE + "stickers/" + w.file + ".png" }; };

const fmt = (v, d) => new Intl.NumberFormat("ko-KR", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
const volText = v => (!(v > 0) ? "" : v >= 1e8 ? fmt(v / 1e8, 1) + "억주" : v >= 1e4 ? fmt(Math.round(v / 1e4), 0) + "만주" : fmt(v, 0) + "주");

// s: {id, name, rank?, cur}, q: {p, prev, vol}
export const buildItem = (s, q) => {
  const pct = q.prev > 0 ? Math.round((q.p / q.prev - 1) * 10000) / 100 : 0, mood = moodOf(pct);
  const price = s.cur === "USD" ? "$" + fmt(q.p, 2) : s.cur === "KRW" ? fmt(q.p, 0) + "원" : fmt(q.p, 2);
  const change = (pct > 0 ? "+" : pct < 0 ? "-" : "") + fmt(Math.abs(pct), 2) + "%";
  return {
    rank: s.rank ?? 0, id: s.id, name: s.name, price, pct, change, volume: volText(q.vol),
    color: pct > 0 ? UP : pct < 0 ? DOWN : FLAT, mood: mood.say, sticker: SITE + "stickers/" + mood.file + ".png",
    line: (s.rank ? s.rank + "위 " : "") + s.name + " " + price + " " + change,
  };
};

export const buildMarket = (mk, list, quotes) => {
  const M = MARKETS[mk], iq = quotes[M.index.id];
  return {
    label: M.label,
    index: iq ? buildItem({ ...M.index, cur: "pt" }, iq) : null,
    comment: iq ? wordOf(buildItem({ ...M.index, cur: "pt" }, iq).pct) : null,
    stocks: list.map((s, i) => quotes[s.id] ? buildItem({ id: s.id, name: s.name, rank: i + 1, cur: M.cur }, quotes[s.id]) : null).filter(Boolean),
  };
};

const chartUrl = id => "https://query1.finance.yahoo.com/v8/finance/chart/" + encodeURIComponent(id) + "?range=1d&interval=1d";
async function quoteOf(id) {
  const r = await fetch(chartUrl(id), { headers: { "User-Agent": "Mozilla/5.0 (dororong-widget quotes)" } });
  if (!r.ok) return null;
  const m = (await r.json())?.chart?.result?.[0]?.meta;
  return m?.regularMarketPrice > 0 ? { p: m.regularMarketPrice, prev: m.chartPreviousClose ?? m.previousClose ?? null, vol: m.regularMarketVolume ?? null } : null;
}

async function main() {
  const top = JSON.parse(await readFile("data/top5.json", "utf8"));
  const ids = [MARKETS.kr.index.id, MARKETS.us.index.id, ...top.kr.map(s => s.id), ...top.us.map(s => s.id)];
  const quotes = {};
  for (const id of ids) { const q = await quoteOf(id); if (q) quotes[id] = q; }
  if (Object.keys(quotes).length < ids.length / 2) throw new Error("too many failed quotes");
  const data = { at: new Date().toISOString().replace(/\.\d+Z$/, "Z"), rankedAt: top.at, kr: buildMarket("kr", top.kr, quotes), us: buildMarket("us", top.us, quotes) };
  await mkdir("site", { recursive: true });
  await cp("stickers", "site/stickers", { recursive: true });
  await cp("data/top5.json", "site/top5.json");
  await cp("scriptable", "site/scriptable", { recursive: true });
  await writeFile("site/quotes.json", JSON.stringify(data, null, 1) + "\n");
  console.log(Object.keys(quotes).length + "/" + ids.length + " quotes");
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(e => { console.error(e.message); process.exit(1); });
