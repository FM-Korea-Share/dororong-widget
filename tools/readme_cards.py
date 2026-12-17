"""README 카드뉴스 5장(docs/img/card-01~05.png, 1080x1080)을 tools/readme-cards.html에서 만든다.
휴대폰 폭(약 360pt)에서 본문 글자가 12pt 이상 보이도록 정사각형에 큰 글자로 만든다.
    python3 tools/readme_cards.py
"""
import pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "img"
OUT.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    page = b.new_page(viewport={"width": 1100, "height": 1100})
    page.goto((ROOT / "tools" / "readme-cards.html").as_uri())
    page.wait_for_timeout(500)
    for i in range(1, 6):
        page.locator(f"#c{i}").screenshot(path=str(OUT / f"card-0{i}.png"))
        print("wrote", f"card-0{i}.png")
    b.close()
