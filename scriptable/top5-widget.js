// 도로롱 위젯 · 거래량 Top 5 (Scriptable용)
// 사용법: Scriptable 앱에서 새 스크립트를 만들고 이 내용을 통째로 붙여넣는다.
// 홈 화면에 Scriptable 위젯을 추가 → 길게 눌러 '위젯 편집' → Script에서 이 스크립트를 고른다.
// Parameter 칸을 비워 두면 시간 따라 자동: 한국장(평일 한국 시간 9:00~15:30)에는 한국, 그 밖에는 미국.
// kr 이라고 쓰면 항상 한국, us 라고 쓰면 항상 미국 Top 5를 보여준다.

const DATA = "https://fm-korea-share.github.io/dororong-widget/quotes.json";
const BG = new Color("#11151D"), INK = new Color("#EEF1F6"), GRAY = new Color("#EEF1F6", 0.7);

// 한국장 시간인지: 한국 시간 평일 9:00~15:30 (휴대폰 시간대와 상관없이 한국 시간 기준)
function koreaMarketOpen(now) {
  const kst = new Date(now.getTime() + 9 * 3600 * 1000);
  const day = kst.getUTCDay(), minutes = kst.getUTCHours() * 60 + kst.getUTCMinutes();
  return day >= 1 && day <= 5 && minutes >= 9 * 60 && minutes < 15 * 60 + 30;
}
const param = String(args.widgetParameter || "auto").trim().toLowerCase();
const mk = param === "us" || param === "미국" ? "us"
  : param === "kr" || param === "한국" ? "kr"
  : koreaMarketOpen(new Date()) ? "kr" : "us";
const family = config.widgetFamily || "large";

async function loadImage(url) {
  try { return await new Request(url).loadImage(); } catch (e) { return null; }
}

function text(stack, s, size, opts = {}) {
  const t = stack.addText(String(s));
  t.font = opts.bold ? Font.boldSystemFont(size) : opts.semibold ? Font.semiboldSystemFont(size) : Font.systemFont(size);
  t.textColor = opts.color || INK;
  t.lineLimit = 1;
  if (opts.shrink) t.minimumScaleFactor = opts.shrink;
  return t;
}

async function row(w, item, size) {
  const r = w.addStack();
  r.layoutHorizontally();
  r.centerAlignContent();
  r.url = naverOrYahoo(item);
  const img = await loadImage(item.sticker);
  if (img) { const i = r.addImage(img); i.imageSize = new Size(size * 1.3, size); i.cornerRadius = 6; i.applyFillingContentMode(); r.addSpacer(8); }
  const left = r.addStack();
  left.layoutVertically();
  text(left, item.name, 13, { semibold: true, shrink: 0.7 });
  text(left, item.rank ? item.rank + "위 · " + item.volume : "지수", 11, { color: GRAY });
  r.addSpacer();
  const right = r.addStack();
  right.layoutVertically();
  rightText(right, item.price, 13, { semibold: true });
  rightText(right, item.change, 12, { semibold: true, color: new Color(item.color) });
}

// 오른쪽 끝에 딱 붙는 글자: 앞에 빈 공간을 두어 줄마다 오른쪽 끝을 맞춘다
function rightText(stack, s, size, opts) {
  const line = stack.addStack();
  line.addSpacer();
  return text(line, s, size, opts);
}

function naverOrYahoo(item) {
  if (/^\d{6}\.KS$/.test(item.id)) return "https://m.stock.naver.com/domestic/stock/" + item.id.slice(0, 6) + "/total";
  return "https://finance.yahoo.com/quote/" + encodeURIComponent(item.id);
}

async function build() {
  const w = new ListWidget();
  w.backgroundColor = BG;
  w.setPadding(14, 14, 14, 14);
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  let data;
  try { data = await new Request(DATA).loadJSON(); } catch (e) { data = null; }
  const m = data && data[mk];
  if (!m || !m.index) { text(w, "시세를 받지 못했어요", 15, { semibold: true }); text(w, "잠시 후 다시 열어 주세요", 12, { color: GRAY }); return w; }

  const idx = m.index;
  if (family === "small") {
    w.url = naverOrYahoo(m.stocks[0] || idx);
    const top = m.stocks[0] || idx;
    const img = await loadImage(top.sticker);
    if (img) { const i = w.addImage(img); i.imageSize = new Size(90, 60); i.cornerRadius = 8; i.centerAlignImage(); w.addSpacer(6); }
    text(w, m.label + " 거래량 1위", 11, { color: GRAY });
    text(w, top.name, 15, { semibold: true, shrink: 0.7 });
    const line = w.addStack();
    text(line, top.price, 13, { semibold: true, shrink: 0.7 });
    line.addSpacer(6);
    text(line, top.change, 13, { semibold: true, color: new Color(top.color) });
    return w;
  }

  const head = w.addStack();
  head.centerAlignContent();
  text(head, m.label + " 거래량 Top 5", 15, { bold: true });
  head.addSpacer();
  text(head, idx.name + " " + idx.change, 13, { semibold: true, color: new Color(idx.color) });
  w.addSpacer(8);

  const rows = family === "medium" ? m.stocks.slice(0, 3) : m.stocks;
  if (family !== "medium") {
    const hero = w.addStack();
    hero.centerAlignContent();
    const img = await loadImage(idx.sticker);
    if (img) { const i = hero.addImage(img); i.imageSize = new Size(84, 60); i.cornerRadius = 8; i.applyFillingContentMode(); hero.addSpacer(12); }
    const hv = hero.addStack();
    hv.layoutVertically();
    text(hv, idx.name + " · " + idx.mood, 12, { color: GRAY });
    text(hv, idx.price, 28, { bold: true, shrink: 0.6 });
    w.addSpacer(10);
  }
  for (const item of rows) { await row(w, item, family === "medium" ? 22 : 30); w.addSpacer(family === "medium" ? 4 : 5); }
  w.addSpacer();
  if (family !== "medium" && m.comment) { await wordOfDay(w, m.comment); w.addSpacer(); }
  footer(w, data);
  return w;
}

// 오늘의 한마디: 도로롱 스티커 + 시장 분위기에 맞춘 한 줄
async function wordOfDay(w, comment) {
  const box = w.addStack();
  box.layoutHorizontally();
  box.centerAlignContent();
  box.backgroundColor = new Color("#1C2230");
  box.cornerRadius = 12;
  box.setPadding(6, 6, 6, 10);
  const img = await loadImage(comment.sticker);
  if (img) { const i = box.addImage(img); i.imageSize = new Size(46, 34); i.cornerRadius = 8; i.applyFillingContentMode(); box.addSpacer(10); }
  const v = box.addStack();
  v.layoutVertically();
  text(v, "오늘의 한마디", 10, { color: GRAY });
  const t = text(v, comment.text, 13, { semibold: true });
  t.lineLimit = 2;
  box.addSpacer();
}

// 맨 아래 줄: 왼쪽은 시세 받은 시각, 오른쪽은 업데이트 주기
function footer(w, data) {
  const when = new Date(data.at);
  const line = w.addStack();
  line.centerAlignContent();
  text(line, "시세 " + when.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }) + " 기준", 10, { color: GRAY });
  line.addSpacer();
  text(line, "15분마다 업데이트", 10, { color: GRAY });
}

const widget = await build();
if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentLarge();
Script.complete();
