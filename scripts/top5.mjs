// 한국·미국 대표 종목 중 오늘 거래량 Top 5를 골라 data/top5.json에 저장한다.
// GitHub Actions가 하루 2번 실행한다. 실행: node scripts/top5.mjs
import { writeFile, mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { KR, US } from "./universe.mjs";

export const rankTop = (quotes, n) =>
  quotes.filter(q => q.vol > 0).sort((a, b) => b.vol - a.vol).slice(0, n);

export const readQuote = reply => {
  const vol = reply?.chart?.result?.[0]?.meta?.regularMarketVolume;
  return typeof vol === "number" && vol > 0 ? vol : null;
};

const chartUrl = id => "https://query1.finance.yahoo.com/v8/finance/chart/" + encodeURIComponent(id) + "?range=1d&interval=1d";

async function volumeOf([id, name]) {
  const r = await fetch(chartUrl(id), { headers: { "User-Agent": "Mozilla/5.0 (dororong-widget top5)" } });
  if (!r.ok) return { id, name, vol: null, status: r.status };
  return { id, name, vol: readQuote(await r.json()) };
}

async function market(list) {
  const out = [];
  for (let i = 0; i < list.length; i += 6) out.push(...await Promise.all(list.slice(i, i + 6).map(volumeOf)));
  const ok = out.filter(q => q.vol > 0);
  console.log(`${ok.length}/${list.length} quotes; failed: ${out.filter(q => !(q.vol > 0)).map(q => q.id + (q.status ? "(" + q.status + ")" : "")).join(", ") || "none"}`);
  if (ok.length < list.length / 2) throw new Error("too many failed quotes, keeping the old file");
  return rankTop(ok, 5).map(({ id, name, vol }) => ({ id, name, vol }));
}

async function main() {
  const data = { at: new Date().toISOString().replace(/\.\d+Z$/, "Z"), kr: await market(KR), us: await market(US) };
  await mkdir("data", { recursive: true });
  await writeFile("data/top5.json", JSON.stringify(data, null, 1) + "\n");
  console.log(JSON.stringify(data));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(e => { console.error(e.message); process.exit(1); });
