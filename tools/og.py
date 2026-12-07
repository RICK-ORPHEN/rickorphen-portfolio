# 共有カード（public/og.png, 1200×630）を、実際のサイトの最初の画面から撮る。
# 使い方: npm run build && npx vite preview --port 4173 を動かしたまま  python3 tools/og.py
# /?og を付けると、上のバー・説明文・ヒントが消えて、名前と目とキャッチコピーだけになる（src/style.css の .og）。
import sys
from playwright.sync_api import sync_playwright

out = sys.argv[1] if len(sys.argv) > 1 else 'public/og.png'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1200, 'height': 630}, device_scale_factor=1)
    pg.goto('http://localhost:4173/?og', wait_until='networkidle')
    pg.wait_for_function('window.rickEye')
    # 縞は細い線だけ、軌道の物体は外して、名前と目を読みやすくする
    pg.evaluate("() => { rickEye.setSats(false); const d = document.querySelector('#dial'); d.value = 24; d.dispatchEvent(new Event('input')); }")
    pg.wait_for_timeout(7500)
    pg.mouse.move(300, 325)  # the eye follows the pointer for a few seconds: bring it home just before the photo
    pg.mouse.move(304, 327)  # so it looks straight out of the card
    pg.wait_for_timeout(1800)
    pg.screenshot(path=out)
    b.close()
print('wrote', out)
