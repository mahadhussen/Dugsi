#!/usr/bin/env python3
"""The Quran as a book, on the screen itself: what the unit tests cannot see.

    npm run build
    python3 scripts/browser/book.py [part ...]

Needs Playwright for Python and Chrome. Serves out/ by itself. Parts:
  pages[:WxH][:large]   every one of the 604 pages: the right words, on the right
                        line, from right to left, inside the frame
  use                   turning, places, listening, the verse sheet, reciting
  sound                 a recording that breaks off goes on by itself
"""
import asyncio, functools, http.server, io, json, pathlib, re, struct, subprocess, sys, threading, time, wave
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]


class Net:
    """The line one recording comes on: how far into the file it reaches, and
    what it does there. "up", "down" (it is cut), "refused" (the server says no), "hangs" (nothing
    more comes) or "dead" (nothing ever comes on the lines that were open)."""
    lines = []

    def __init__(self):
        self.state, self.reach, self.age = "up", None, 0
        self.asked, self.slow = [], {}  # verse files: which, and how many seconds one takes (None: it stops)
        Net.lines.append(self)
        self.path = f"/__ljud/{len(Net.lines) - 1}/"

    def cut(self, how="down"):
        self.state = how
        self.age += 1

    def mend(self):
        self.state, self.reach = "up", None


RATE = 192000  # bytes a second: 48 kHz, 16 bit, stereo
SPAN = 10  # seconds a verse


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

    def do_GET(self):
        if not self.path.startswith("/__ljud/"):
            return super().do_GET()
        net = Net.lines[int(self.path.split("/")[2])]
        verse = re.search(r"/(\d{6})\.mp3", self.path)
        if verse:
            return self.one_verse(net, verse[1])
        size = 44 + 190 * SPAN * RATE
        head = b"RIFF" + struct.pack("<I", size - 8) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 2, 48000, RATE, 4, 16) + b"data" + struct.pack("<I", size - 44)
        at = int((re.match(r"bytes=(\d+)-", self.headers.get("Range") or "") or [0, 0])[1])
        if net.state == "down":
            return self.connection.close()
        if net.state == "refused":
            return self.send_error(503)
        age = net.age
        self.send_response(206)
        for k, v in {"Content-Type": "audio/wav", "Accept-Ranges": "bytes", "Content-Range": f"bytes {at}-{size - 1}/{size}", "Content-Length": size - at, "Cache-Control": "no-store"}.items():
            self.send_header(k, str(v))
        self.end_headers()
        try:
            while at < size:
                while net.reach is not None and at >= 44 + net.reach * RATE:
                    if net.state in ("down", "refused"):
                        return self.connection.close()
                    if net.state == "dead" and net.age != age:
                        return time.sleep(60)
                    time.sleep(0.1)
                part = head[at:] if at < 44 else bytes(min(65536, size - at))
                self.wfile.write(part)
                at += len(part)
        except OSError:
            pass  # the player has asked for another part

    def one_verse(self, net, verse):
        """Two seconds of silence, all at once, or dripping, or never whole."""
        net.asked.append(verse)
        slow = net.slow.get(verse, 0)
        self.send_response(200)
        self.send_header("Content-Type", "audio/wav")
        self.send_header("Content-Length", str(len(SILENCE)))
        self.end_headers()
        step = len(SILENCE) // 50 + 1
        try:
            for i in range(50):
                if slow is None and i == 20:
                    return time.sleep(120)
                self.wfile.write(SILENCE[i * step:(i + 1) * step])
                time.sleep((slow or 0) / 50)
        except OSError:
            pass

    def copyfile(self, *a):
        try:
            super().copyfile(*a)
        except (BrokenPipeError, ConnectionResetError):
            pass  # the page was closed before the file was sent


http.server.ThreadingHTTPServer.request_queue_size = 256
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT / "out")))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{server.server_port}"
bad = []
_wav = io.BytesIO()
with wave.open(_wav, "wb") as w:
    w.setparams((1, 2, 8000, 0, "NONE", ""))
    w.writeframes(bytes(2 * 8000 * 2))
SILENCE = _wav.getvalue()


def check(ok, name, seen=""):
    print(("ok   " if ok else "FAIL ") + name + (f"  {seen}" if not ok else ""), flush=True)
    if not ok:
        bad.append(name)


async def page_at(br, size, path, settings=None, store=None, **more):
    w, h = map(int, size.split("x"))
    c = await br.new_context(viewport={"width": w, "height": h}, has_touch=w < 1024, is_mobile=w < 1024, **{"reduced_motion": "reduce", **more})
    s = {"lang": "sv", **(settings or {})}
    keep = {"dugsi:settings:v1": s, **(store or {})}
    await c.add_init_script("if(!sessionStorage.seen){sessionStorage.seen=1;" + "".join(f"localStorage.setItem({json.dumps(k)},{json.dumps(json.dumps(v))});" for k, v in keep.items()) + "}")
    p = await c.new_page()
    p.errors = []
    p.on("pageerror", lambda e: p.errors.append(str(e)[:200]))
    await p.goto(BASE + path)
    return p


PAGES = """async ([want, from, to]) => {
  const out = { pages: 0, words: 0, bad: [], small: 999, scroll: 0 };
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const until = async (n) => { for (let i = 0; i < 600; i++) { if (document.querySelector(`[data-page="${n}"]`)) return true; await new Promise((r) => setTimeout(r, 16)); } return false; };
  await until(from); await document.fonts.ready; await new Promise((r) => setTimeout(r, 400));
  for (let n = from; n <= to;) {
    if (!(await until(n))) { out.bad.push(`${n} never came`); break; }
    await frame();
    const all = [...document.querySelectorAll('[data-page]')];
    for (const el of all) {
      const p = +el.dataset.page, lines = [...el.querySelectorAll('.mtext > *')], box = el.getBoundingClientRect(), large = el.classList.contains('mpage-large');
      out.pages++;
      if (lines.length !== want[p - 1].length) out.bad.push(`${p} has ${lines.length} lines`);
      let above = -1e9, last = null;
      lines.forEach((line, i) => {
        const parts = line.classList.contains('mline-t') ? [...line.querySelectorAll('.word, .ayah-marker')] : [line];
        const says = parts.map((e) => e.matches('.ayah-marker') ? `(${e.getAttribute('aria-label').match(/\\d+/)[0]})` : e.textContent.trim());
        if (JSON.stringify(says) !== JSON.stringify(want[p - 1][i])) out.bad.push(`${p} line ${i + 1} says ${says.join(' ').slice(0, 60)}`);
        out.words += parts.length;
        const size = parseFloat(getComputedStyle(line).fontSize);
        if (line.classList.contains('mline-t')) out.small = Math.min(out.small, size);
        for (const e of parts) {
          const r = e.getBoundingClientRect(), mid = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2;
          if (r.left < box.left - 1 || r.right > box.right + 1) out.bad.push(`${p} line ${i + 1} sticks out`);
          if (last && Math.abs(y - last.y) < size * 0.8) { if (mid >= last.mid) out.bad.push(`${p} line ${i + 1} order`); }
          else if (last && y < last.y) out.bad.push(`${p} line ${i + 1} is above the one before`);
          last = { mid, y };
        }
      });
      const t = el.querySelector('.mtext');
      if (t.scrollHeight > t.clientHeight + 4) out.bad.push(`${p} is cut off`);
    }
    if (document.documentElement.scrollWidth > innerWidth + 1) out.bad.push(`${n} scrolls sideways`);
    n += all.length;
    if (n <= to) dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
  }
  out.bad = [...new Set(out.bad)]; out.n = out.bad.length; out.bad = out.bad.slice(0, 6);
  return out;
}"""


async def pages(br, want, size, large):
    async def part(a, b):
        p = await page_at(br, size, f"/quran/?page={a}", {"largeText": large, "showTranslation": True})
        r = await p.evaluate(PAGES, [want, a, b])
        r["errors"] = p.errors
        await p.context.close()
        return r

    rs = await asyncio.gather(*[part(a, b) for a, b in [(1, 150), (151, 300), (301, 450), (451, 604)]])
    seen = sum(r["pages"] for r in rs)
    name = f"pages {size}{' large' if large else ''}: {seen} pages, {sum(r['words'] for r in rs)} words, letters from {min(r['small'] for r in rs):.1f} px"
    check(seen == 604 and not any(r["n"] or r["errors"] for r in rs), name, [(r["bad"], r["errors"]) for r in rs if r["n"] or r["errors"]])


async def shown(p):
    return await p.evaluate("[...document.querySelectorAll('[data-page]')].map(e=>+e.dataset.page)")


async def is_page(p, n, name):
    try:
        await p.wait_for_function("n=>!!document.querySelector(`[data-page=\"${n}\"]`)", arg=n, timeout=8000)
        check(True, name)
    except Exception:
        check(False, name, await shown(p))


async def named(p, n, name):
    """The page that lies open and the page the bar names are one and the same."""
    await is_page(p, n, name)
    try:
        await p.wait_for_function("n=>document.querySelector('header').innerText.includes(`Sida ${n}`)", arg=n, timeout=4000)
    except Exception:
        check(False, name + ": the bar says so too", await p.inner_text("header"))


SWIPE = """([x0,y0,x1,y1])=>{const e=document.querySelector('.mtext'),t=(x,y)=>new Touch({identifier:1,target:e,clientX:x,clientY:y});
e.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[t(x0,y0)],changedTouches:[t(x0,y0)]}));e.dispatchEvent(new TouchEvent('touchend',{bubbles:true,touches:[],changedTouches:[t(x1,y1)]}))}"""


async def use(br):
    # --- turning, on a phone
    p = await page_at(br, "390x844", "/quran/?surah=36&verse=1")
    await is_page(p, 440, "Ya-Sin opens on page 440")
    await p.get_by_role("button", name="Nästa sida").click()
    await is_page(p, 441, "the button to the left turns onwards")
    await p.evaluate(SWIPE, [100, 400, 260, 410])
    await is_page(p, 442, "a stroke to the right turns onwards")
    await p.evaluate(SWIPE, [260, 400, 100, 410])
    await is_page(p, 441, "a stroke to the left turns back")
    await p.evaluate(SWIPE, [8, 400, 200, 400])
    await p.evaluate(SWIPE, [100, 300, 170, 500])
    await p.wait_for_timeout(400)
    check(await shown(p) == [441], "the edge of the phone, and scrolling, do not turn", await shown(p))
    for _ in range(5):
        await p.keyboard.press("ArrowLeft")
    await is_page(p, 446, "five quick turns are five pages")
    check("As-Saffat" in await p.inner_text("header"), "the bar names the surah that was turned to", await p.inner_text("header"))
    await p.wait_for_timeout(700)
    await p.goto(BASE + "/quran/")
    await is_page(p, 446, "it opens where it was left")
    await p.get_by_role("link", name="Alla suror").click()
    await p.get_by_role("link", name="Fortsätt läsa").click()
    await is_page(p, 446, "Continue reading goes back to the same page")
    await p.goto(BASE + "/surahs/")
    await p.get_by_role("button", name="Sura 2, Al-Baqarah").click()
    await is_page(p, 2, "a surah in the list opens on its first page")
    await p.goto(BASE + "/surahs/")
    await p.get_by_label("Sök i Koranen").fill("2:255")
    await p.get_by_role("button", name="Vers 2:255").click()
    await is_page(p, 42, "a verse that was searched for opens on its page")
    check(await p.evaluate("[...document.querySelectorAll('.book style')].some(s=>s.textContent.includes('2:255'))"), "and is marked")
    await p.wait_for_timeout(700)
    await p.goto(BASE + "/surahs/")
    await p.get_by_role("button", name="Sura 2, Al-Baqarah").click()
    await named(p, 2, "the surah one is in opens on its first page too")
    await p.keyboard.press("ArrowLeft")
    await named(p, 3, "(page 3)")
    gear = p.get_by_role("button", name="Sök i Koranen")
    await gear.focus()
    await p.keyboard.press("Enter")
    await p.get_by_role("dialog").wait_for()
    inside = "!!document.activeElement.closest('[role=dialog]')"
    check(await p.evaluate(inside), "a sheet takes the focus")
    await p.get_by_role("dialog").get_by_role("button", name="Al-Baqarah").first.click()
    await named(p, 2, "and so it does from the search in the book")
    gear = p.get_by_role("button", name="Röst, text och betydelse")
    await gear.focus()
    await p.keyboard.press("Enter")
    await p.get_by_role("dialog").wait_for()
    check(await p.evaluate(inside), "the options take the focus")
    for _ in range(40):
        await p.keyboard.press("Tab")
        if not await p.evaluate(inside):
            break
    check(await p.evaluate(inside), "Tab stays in the sheet")
    await p.keyboard.press("Escape")
    check(await gear.evaluate("e=>e===document.activeElement"), "and the focus goes back to the button")
    await p.goto(BASE + "/quran/?surah=2&from=255&to=257")
    await named(p, 42, "a link to a passage opens at it, whatever the mode")
    r = await p.evaluate("(()=>{const m=document.querySelector('.ayah-marker'),b=m.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2;return [-21,0,21].map(dy=>document.elementFromPoint(x,y+dy)===m)})()")
    check(all(r), "the ring of a verse can be hit in 44 px of height", r)
    await gear.click()
    await p.get_by_role("dialog").get_by_role("button", name=re.compile("Röst")).first.click()
    await p.get_by_role("dialog", name="Välj röst").wait_for()
    await p.keyboard.press("Escape")
    check(await gear.evaluate("e=>e===document.activeElement"), "a sheet opened from a sheet gives the focus back to the page", await p.evaluate("document.activeElement.outerHTML.slice(0,90)"))
    # every hidden word can be pressed, also beside a ring
    under = """()=>[...document.querySelectorAll('.word-mask')].filter(w=>{w.scrollIntoView({block:'center'});const r=w.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !w.contains(h)}).length"""
    for w in (360, 390):
        await p.set_viewport_size({"width": w, "height": 844})
        for n in (585, 3, 42, 440, 583):
            await p.goto(BASE + f"/quran/?page={n}&mode=recite")
            await is_page(p, n, f"(page {n})")
            await gear.click()
            await p.get_by_role("radio", name="Alla", exact=True).click()
            await p.get_by_role("button", name="Klar").click()
            await p.wait_for_timeout(250)
            all_, lost = await p.locator(".word-mask").count(), await p.evaluate(under)
            check(all_ > 40 and lost == 0, f"{w} px, page {n}: every hidden word can be pressed", (all_, lost))
    await p.set_viewport_size({"width": 390, "height": 844})
    await p.goto(BASE + "/quran/?surah=2&mode=listen")
    await p.goto(BASE + "/404.html")
    await p.get_by_role("link", name="Till startsidan").click()
    await p.wait_for_url(BASE + "/")
    check(True, "an address that leads nowhere leads home")
    await p.goto(BASE + "/quran/?surah=2&verse=255")
    await is_page(p, 42, "(page 42)")
    # --- the sheet of a verse
    await p.locator('[data-sv="2:255"] .word').first.click()
    await p.get_by_role("dialog").wait_for()
    check("vers 255" in (await p.get_by_role("dialog").get_attribute("aria-label") or "").lower() or "2:255" in (await p.get_by_role("dialog").inner_text()), "a word opens the sheet of its verse", (await p.get_by_role("dialog").inner_text())[:80])
    await p.get_by_role("button", name="Spara", exact=True).click()
    await p.get_by_role("button", name="Stäng").click()
    await p.goto(BASE + "/surahs/")
    await p.get_by_role("tab", name="Sparat").click()
    check("Al-Baqarah" in await p.inner_text("main"), "a saved verse is under Saved")
    # --- larger text, the meaning, the language
    await p.goto(BASE + "/quran/?surah=2&verse=255")
    await is_page(p, 42, "(page 42)")
    check(await p.locator(".book-meaning li").count() >= 4, "the meaning stands under the page")
    await p.get_by_role("button", name="Röst, text och betydelse").click()
    await p.get_by_role("radio", name="Större text").click()
    await p.get_by_role("switch", name="Betydelse").click()
    await p.get_by_role("button", name="Klar").click()
    size = await p.evaluate("parseFloat(getComputedStyle(document.querySelector('.mtext')).fontSize)")
    check(size >= 36 and await p.locator(".book-meaning ol").count() == 0, "larger text, and the page without its meaning", size)
    check(not p.errors, "no script errors on the phone", p.errors)
    await p.context.close()

    # --- two pages
    p = await page_at(br, "1440x900", "/quran/?surah=36&verse=1")
    await is_page(p, 440, "two pages lie open")
    check(await shown(p) == [439, 440], "the odd page on the right", await shown(p))
    r = await p.evaluate("[...document.querySelectorAll('[data-page]')].map(e=>e.getBoundingClientRect().left)")
    check(r[0] > r[1], "the first page is the right one", r)
    await p.keyboard.press("ArrowLeft")
    await is_page(p, 442, "a turn is two pages")
    await p.set_viewport_size({"width": 1366, "height": 768})
    await p.wait_for_timeout(500)
    check(len(await shown(p)) == 1, "one page where two do not fit", await shown(p))
    await p.context.close()

    # --- a page longer than the screen stops at the verse that was asked for
    for size, large in [("1366x768", False), ("844x390", False), ("390x844", True), ("1440x900", True)]:
        p = await page_at(br, size, "/quran/?surah=2&verse=255", {"largeText": large})
        await is_page(p, 42, f"{size}{' large' if large else ''}: (page 42)")
        await p.wait_for_timeout(700)
        r = await p.evaluate("""()=>{const w=document.querySelector('[data-sv="2:255"] .word').getBoundingClientRect(),h=Math.max(0,document.querySelector('.page-header').getBoundingClientRect().bottom);return [w.top-h,innerHeight]}""")
        check(-4 <= r[0] < r[1] * 0.5, f"{size}{' large' if large else ''}: the verse is in the upper half", r)
        await p.context.close()

    # --- listening
    # Every verse is a short silence, and the timings of whole surahs are out of
    # reach, so the engine reads verse by verse without the network.
    p = await page_at(br, "390x844", "/quran/?surah=36&verse=11&mode=listen")
    await p.route(re.compile(r"\.mp3"), lambda r: r.fulfill(status=200, content_type="audio/wav", body=SILENCE, headers={"Access-Control-Allow-Origin": "*"}))
    await p.route(re.compile(r"mp3quran\.net/api"), lambda r: r.abort())
    await p.reload()
    await is_page(p, 440, "(page 440)")
    await p.get_by_role("button", name="Lyssna", exact=True).click()
    await p.get_by_role("button", name="Pausa").wait_for()
    lit = "v=>[...document.querySelectorAll('.book style')].some(s=>s.textContent.includes(`36:${v}`))"
    await p.wait_for_function(lit, arg=11, timeout=20000)
    check(True, "Listen begins at the verse asked for, and lights it")
    await p.wait_for_function(lit, arg=13, timeout=30000)
    await is_page(p, 441, "the book turns with the Sheikh")
    await p.get_by_role("button", name="Förra sidan").click()
    await named(p, 440, "one can look back while he reads")
    await p.get_by_role("button", name="Pausa").click()
    check(await p.get_by_role("button", name="Lyssna", exact=True).count() == 1, "Pause gives Listen back")
    await p.wait_for_timeout(600)
    await named(p, 440, "the page looked at stays when he stops")
    # He was on page 441, so only a reader who has moved is read to on 440.
    await p.get_by_role("button", name="Lyssna", exact=True).click()
    await p.get_by_role("button", name="Pausa").wait_for()
    await p.wait_for_timeout(900)
    now = await p.evaluate("[...document.querySelectorAll('.book style')].map(s=>s.textContent.match(/36:(\\d+)/)?.[1]).filter(Boolean).map(Number)")
    check(now and now[0] <= 3, "and Listen goes on from there", now)
    await p.get_by_role("button", name="Pausa").click()
    await named(p, 440, "(page 440)")
    await p.get_by_role("button", name="Nästa sida").click()
    await named(p, 441, "and the book turns from there")
    await p.get_by_role("button", name="Lyssna", exact=True).click()
    await p.get_by_role("button", name="Pausa").wait_for()
    await p.get_by_role("button", name="Nästa sida").click()
    await p.get_by_role("button", name="Nästa sida").click()
    await named(p, 443, "one can look ahead while he reads")
    await p.wait_for_timeout(4500)
    await named(p, 443, "and stay there while he reads on")
    await p.get_by_role("button", name="Pausa").click()
    await p.wait_for_timeout(600)
    await named(p, 443, "also when he stops")
    await p.get_by_role("button", name="Nästa sida").click()
    await named(p, 444, "and turn onwards")
    await p.get_by_role("button", name="Förra sidan").click()
    await p.get_by_role("button", name="Förra sidan").click()
    await named(p, 442, "and back")
    await p.get_by_role("button", name="Lyssna", exact=True).click()
    await p.wait_for_function("()=>[...document.querySelectorAll('.book style')].some(s=>s.textContent.includes('36:'))", timeout=20000)
    await p.wait_for_timeout(500)
    await named(p, 442, "Listen goes on from the page that lies open")
    await p.get_by_role("button", name="Pausa").click()
    await p.get_by_role("button", name="Läs själv").click()
    await p.get_by_role("button", name="Börja läsa").wait_for()
    check(True, "Recite is one tap away")
    check(not p.errors, "no script errors while listening", p.errors)
    await p.context.close()

    # --- looking ahead and back again is not moving
    p = await page_at(br, "1440x900", "/quran/?surah=36&verse=40&mode=listen")
    await p.route(re.compile(r"\.mp3"), lambda r: r.fulfill(status=200, content_type="audio/wav", body=SILENCE, headers={"Access-Control-Allow-Origin": "*"}))
    await p.route(re.compile(r"mp3quran\.net/api"), lambda r: r.abort())
    await p.reload()
    await is_page(p, 442, "(page 442)")
    await p.get_by_role("button", name="Lyssna", exact=True).click()
    await p.wait_for_function(lit, arg=40, timeout=20000)
    await p.get_by_role("button", name="Nästa sida").click()
    await p.get_by_role("button", name="Förra sidan").click()
    await p.get_by_role("button", name="Pausa").click()
    await p.wait_for_timeout(600)
    now = await p.evaluate("[...document.querySelectorAll('.book style')].map(s=>s.textContent.match(/36:(\\d+)/)?.[1]).filter(Boolean).map(Number)")
    check(now and 40 <= now[0] <= 42, "looking ahead and back keeps the verse he was on", now)
    await named(p, 442, "and its page")
    await p.context.close()

    # --- reciting: the result
    for size in ["390x844", "1440x900"]:
        p = await page_at(br, size, "/quran/?surah=112&mode=recite&demo=result", {"quranModel": False})
        await p.locator("[data-results]").wait_for()
        await p.wait_for_timeout(500)
        text = await p.inner_text("[data-results]")
        n = await p.evaluate("({ok:document.querySelectorAll('.word-correct').length,miss:document.querySelectorAll('.word-wrong,.word-missing').length,far:document.querySelectorAll('.word-far').length})")
        check(f"{n['ok']} av " in text and n["ok"] > 0 and n["miss"] > 0, f"{size}: the result, and the words marked on the page", (text[:80], n))
        check(n["far"] > 0, f"{size}: words of other surahs are paler while reciting", n)
        top = await p.evaluate("document.querySelector('[data-results]').getBoundingClientRect().top")
        check(0 <= top < 160, f"{size}: the result is in view", top)
        check(not p.errors, f"{size}: no script errors", p.errors)
        await p.context.close()

    # --- turned back before the next surah has come
    for by in ("button", "finger"):
        p = await page_at(br, "390x844", "/about/")
        held, come = [], asyncio.Event()

        async def later(r):
            if await p.locator(".mpage .word").count():  # what page 445 does not need
                held.append(r)
                await come.wait()
            await r.continue_()

        await p.route(re.compile(r"/_next/static/chunks/"), later)
        await p.goto(BASE + "/quran/?page=445&mode=listen")
        await is_page(p, 445, "(page 445)")
        await p.get_by_role("button", name="Nästa sida").click()
        await p.wait_for_timeout(500)
        if by == "button":
            await p.get_by_role("button", name="Förra sidan").click()
        else:
            await p.evaluate(SWIPE, [260, 400, 100, 410])
        await p.wait_for_timeout(500)
        check(len(held) > 0, f"{by}: the next surah was on its way")
        come.set()
        await p.wait_for_timeout(1500)
        await named(p, 445, f"{by}: turned back before the next surah has come, the page stays")
        await p.get_by_role("button", name="Nästa sida").click()
        await named(p, 446, f"{by}: and it turns when asked again")
        await p.context.close()

    # --- learning by heart, and the microphone
    c = await br.new_context(viewport={"width": 390, "height": 844}, permissions=["microphone"], reduced_motion="reduce")
    p = await c.new_page()
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)[:200]))
    await p.add_init_script("""localStorage.setItem('dugsi:settings:v1',JSON.stringify({lang:'sv',quranModel:false}));
      window.webkitSpeechRecognition=class{start(){setTimeout(()=>this.onstart?.(),10)}stop(){setTimeout(()=>this.onend?.(),10)}abort(){this.stop()}addEventListener(){}}""")
    await p.goto(BASE + "/quran/?surah=112&mode=recite")
    await p.get_by_role("button", name="Röst, text och betydelse").click()
    await p.get_by_role("radio", name="Alla", exact=True).click()
    await p.get_by_role("button", name="Klar").click()
    hidden = await p.locator(".word-mask").count()
    await p.locator(".word-mask").first.click()
    check(hidden > 10 and await p.locator(".word-mask").count() == hidden - 1, "a hidden word is shown when pressed", hidden)
    check(await p.get_by_role("dialog").count() == 0, "and does not open the sheet")
    await p.get_by_role("button", name="Börja läsa").click()
    done = p.get_by_role("button", name="Klar")
    await done.wait_for()
    # The lock follows the button by a moment.
    try:
        await p.wait_for_function("()=>document.querySelector('header [aria-label=\"Sök i Koranen\"]').disabled", timeout=2000)
    except Exception:
        pass
    check(await p.get_by_role("button", name="Sök i Koranen").is_disabled(), "nothing else opens while the microphone is on")
    await p.locator("[data-sv] .word:not(.word-mask)").last.click()
    check(await p.get_by_role("dialog").count() == 0, "and a word does not open its verse")
    await done.click()
    await p.get_by_role("alert").filter(has_text="Vi hörde ingen läsning").wait_for(timeout=20000)
    check(True, "silence is said to be silence")
    await p.goto(BASE + "/quran/?surah=36&verse=1&mode=recite")
    await named(p, 440, "(page 440)")
    await p.get_by_role("button", name="Börja läsa").click()
    await done.wait_for()
    await p.get_by_role("button", name="Nästa sida").click()
    await p.get_by_role("button", name="Nästa sida").click()
    await named(p, 442, "one can look ahead while reciting")
    await done.click()
    await p.get_by_role("alert").filter(has_text="Vi hörde ingen läsning").wait_for(timeout=20000)
    await named(p, 442, "the page looked at stays when the microphone stops")
    await p.get_by_role("button", name="Nästa sida").click()
    await named(p, 443, "and the book turns from there")
    await p.get_by_role("button", name="Förra sidan").click()
    await named(p, 442, "and back")
    masks = "[...document.querySelectorAll('.word-mask')].length"
    await p.get_by_role("button", name="Röst, text och betydelse").click()
    await p.get_by_role("radio", name="Alla", exact=True).click()
    before = await p.evaluate(masks)
    await p.get_by_role("button", name="Visa ett ord").click()
    await p.wait_for_timeout(200)
    check(before > 50 and await p.evaluate(masks) == before - 1, "Show a word shows one on the page that lies open", (before, await p.evaluate(masks)))
    await p.get_by_role("button", name="Visa versen").click()
    await p.wait_for_timeout(200)
    check(await p.evaluate(masks) < before - 1 and await shown(p) == [442], "and Show the verse the verse", await shown(p))
    await p.get_by_role("button", name="Klar").click()
    check(not errors, "no script errors while reciting", errors)
    await c.close()


TOUCH = """([kind, x, y]) => {
  const el = window.__at = kind === "touchstart" ? document.querySelector(".mpage .mtext") : window.__at;
  const t = new Touch({ identifier: 1, target: el, clientX: x, clientY: y });
  el.dispatchEvent(new TouchEvent(kind, { bubbles: true, cancelable: true, touches: kind === "touchend" ? [] : [t], changedTouches: [t] }));
}"""
STAGE = "document.querySelector('.book-stage').childElementCount"
FOLD = "[...document.querySelectorAll('.book-stage div')].map((e) => e.style.transform).filter(Boolean).join()"


async def paper(br):
    """The leaf that is seen to turn, with motion on (everything else runs without)."""
    real = "[...document.querySelectorAll('.book-pages:not(.book-held) [data-page]')].map((e) => +e.dataset.page)"
    for size, start, after in (("390x844", 441, [442]), ("1440x900", 441, [443, 444])):
        p = await page_at(br, size, f"/quran/?page={start}", reduced_motion="no-preference")
        await is_page(p, start, f"{size}: page {start} opens")
        await p.wait_for_timeout(500)
        check(await p.evaluate(STAGE) == 0, "nothing lies over a page that is still")
        await p.keyboard.press("ArrowLeft")
        await p.wait_for_function(STAGE + " > 0", timeout=2000)
        a = await p.evaluate(FOLD)
        await p.wait_for_timeout(120)
        check(a != await p.evaluate(FOLD), "the leaf moves")
        check(await p.evaluate(real) == after, "the reader is on the new page while the leaf still turns", await p.evaluate(real))
        check(await p.locator(".book-stage [data-sv], .book-stage [data-page], .book-stage [tabindex]").count() == 0, "the leaf is a picture, not a second page")
        await p.wait_for_function(STAGE + " === 0", timeout=2000)
        for _ in range(3):
            await p.keyboard.press("ArrowRight")
        await p.wait_for_timeout(1200)
        got = await p.evaluate(real)
        check(got == ([439] if size == "390x844" else [437, 438]), "three quick turns back are three turns, and the last leaf has come down", got)
        check(await p.evaluate(STAGE) == 0, "nothing is left over the page")
        check(not p.errors, f"{size}: no script errors", p.errors)
        await p.context.close()

    p = await page_at(br, "390x844", "/quran/?page=441", reduced_motion="no-preference")
    await is_page(p, 441, "page 441 for the finger")
    await p.wait_for_timeout(600)
    await p.evaluate(TOUCH, ["touchstart", 90, 400])
    await p.evaluate(TOUCH, ["touchmove", 104, 401])
    await p.wait_for_function(STAGE + " > 0", timeout=2000)
    seen = []
    for x in (140, 200, 150):
        await p.evaluate(TOUCH, ["touchmove", x, 402])
        seen.append(await p.evaluate(FOLD))
    check(len(set(seen)) == 3, "the leaf follows the finger, there and back")
    check(await p.evaluate(real) == [441], "and nothing is turned until it is let go", await p.evaluate(real))
    await p.evaluate(TOUCH, ["touchmove", 120, 402])
    await p.evaluate(TOUCH, ["touchend", 120, 402])
    await p.wait_for_function(STAGE + " === 0", timeout=2000)
    check(await shown(p) == [441], "let go early the leaf falls back", await shown(p))
    await p.evaluate(TOUCH, ["touchstart", 90, 400])
    for x in (104, 180, 280):
        await p.evaluate(TOUCH, ["touchmove", x, 402])
        await p.wait_for_timeout(60)
    await p.evaluate(TOUCH, ["touchend", 280, 402])
    await p.wait_for_timeout(120)
    check(await p.evaluate(real) == [442], "let go further on the page is turned", await p.evaluate(real))
    await p.wait_for_function(STAGE + " === 0", timeout=2000)
    check(await shown(p) == [442], "once, not twice", await shown(p))
    await p.evaluate(TOUCH, ["touchstart", 290, 400])
    for x in (270, 200, 100):
        await p.evaluate(TOUCH, ["touchmove", x, 402])
        await p.wait_for_timeout(60)
    await p.evaluate(TOUCH, ["touchend", 100, 402])
    await p.wait_for_timeout(900)
    check(await shown(p) == [441], "and back the other way", await shown(p))
    await p.evaluate(TOUCH, ["touchstart", 90, 300])
    await p.evaluate(TOUCH, ["touchmove", 100, 360])
    await p.wait_for_timeout(200)
    check(await p.evaluate(STAGE) == 0, "scrolling lifts no leaf")
    await p.evaluate(TOUCH, ["touchend", 100, 360])
    check(not p.errors, "no script errors under the finger", p.errors)
    await p.context.close()

    # Straight back again, while the leaf is still coming down.
    for size, open_, x in (("390x844", [441], (90, 200)), ("1440x900", [441, 442], (800, 1200))):
        there = open_[0]
        p = await page_at(br, size, f"/quran/?page={there}", reduced_motion="no-preference")
        await is_page(p, there, f"{size}: page {there}, there and back")
        await p.wait_for_timeout(500)
        for wait in (0, 50, 120, 200, 300, 450):
            for a, b in (x, x[::-1]):
                await p.evaluate(TOUCH, ["touchstart", a, 400])
                for k in (0.2, 0.6, 1):
                    await p.evaluate(TOUCH, ["touchmove", a + (b - a) * k, 401])
                    await p.wait_for_timeout(16)
                await p.evaluate(TOUCH, ["touchend", b, 401])
                if (a, b) == x:
                    await p.wait_for_timeout(wait)
            await p.wait_for_timeout(900)
            check(await p.evaluate(real) == open_ and await p.evaluate(STAGE) == 0, f"there and back within {wait} ms is where it began", await p.evaluate(real))
            if await p.evaluate(real) != open_:
                await p.goto(BASE + f"/quran/?page={there}")
                await is_page(p, there, "again")
        await p.context.close()

    # The page is turned by somebody else (the Sheikh, a key) under the finger.
    p = await page_at(br, "390x844", "/quran/?page=441", reduced_motion="no-preference")
    await is_page(p, 441, "page 441 under a finger that holds")
    await p.wait_for_timeout(500)
    await p.evaluate(TOUCH, ["touchstart", 90, 400])
    await p.evaluate(TOUCH, ["touchmove", 110, 400])
    await p.wait_for_function(STAGE + " > 0", timeout=2000)
    await p.evaluate(TOUCH, ["touchmove", 180, 400])
    await p.keyboard.press("ArrowLeft")
    await p.wait_for_timeout(900)
    await p.evaluate(TOUCH, ["touchmove", 190, 400])
    await p.evaluate(TOUCH, ["touchend", 190, 400])
    check(await p.evaluate(real) == [442] and await p.locator(".book-held").count() == 0 and await p.evaluate(STAGE) == 0, "the leaf that was held is let go", await p.evaluate(real))
    await p.evaluate(TOUCH, ["touchstart", 290, 400])
    for x in (270, 200, 100):
        await p.evaluate(TOUCH, ["touchmove", x, 402])
        await p.wait_for_timeout(30)
    await p.evaluate(TOUCH, ["touchend", 100, 402])
    await p.wait_for_timeout(900)
    check(await p.evaluate(real) == [441], "and the next stroke turns", await p.evaluate(real))
    await p.evaluate(TOUCH, ["touchstart", 90, 400])
    await p.evaluate(TOUCH, ["touchmove", 110, 400])
    await p.wait_for_function(STAGE + " > 0", timeout=2000)
    await p.set_viewport_size({"width": 844, "height": 390})
    await p.wait_for_timeout(300)
    check(await p.evaluate(STAGE) == 0, "nor does it stay in the old size when the phone is turned")
    await p.context.close()

    p = await page_at(br, "390x844", "/quran/?page=441")
    await is_page(p, 441, "page 441 for who wants no motion")
    await p.evaluate("window.lifted = 0; new MutationObserver(() => window.lifted++).observe(document.querySelector('.book-stage'), { childList: true })")
    await p.keyboard.press("ArrowLeft")
    await is_page(p, 442, "the page turns")
    check(await p.evaluate("window.lifted") == 0, "with no motion where it is not wanted")
    await p.context.close()


INKS = "[...new Set([...document.querySelectorAll('.mpage .word')].map((e) => [...e.classList].find((c) => c.startsWith('tj-'))).filter(Boolean))].sort()"
THREE = ["tj-ghunnah", "tj-madd-muttasil", "tj-qalqalah"]


async def colours(br):
    p = await page_at(br, "390x844", "/quran/?page=441", {"showTajweed": False})
    await is_page(p, 441, "page 441 for who had the old default")
    check(await p.evaluate(INKS) == THREE, "the page has three colours from the start", await p.evaluate(INKS))
    check((await p.locator(".mpage-foot li").all_inner_texts()) == ["dra ut", "i näsan", "studsa"], "their key is at the foot of the page")
    notes = p.get_by_role("region", name="Färgerna på sidan")
    check(await notes.locator("li").count() == 3 and "Håll kvar vokalen" in await notes.inner_text(), "and what they mean under it", await notes.inner_text())
    # Measured on the letters: the words' own boxes always fill the line.
    gap = """() => { const out = [];
      for (const l of document.querySelectorAll('.mline-t:not(.mline-c)')) {
        const w = [...l.querySelectorAll('.word')].map((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); });
        for (let i = 1; i < w.length; i++) { const d = (w[i - 1].left - w[i].right) / parseFloat(getComputedStyle(l).fontSize); if (d < 1.3) out.push(d); }
      }
      return out.sort((a, b) => a - b)[out.length >> 1]; }"""
    await p.goto(BASE + "/quran/?page=440")
    await is_page(p, 440, "a page with short lines")
    near = await p.evaluate(gap)
    await p.add_style_tag(content=".mline-t { --fill: 1 !important }")
    wide = await p.evaluate(gap)
    check(near < 0.3 and wide > near * 1.4, "the words of a line stand together", [near, wide])
    await p.goto(BASE + "/quran/?page=441")
    await is_page(p, 441, "back on page 441")
    await p.locator('[data-sv="36:14"]').first.click()
    sheet = p.get_by_role("dialog").get_by_role("region", name="Så läser du orden")
    await sheet.wait_for(timeout=5000)
    check("Madd Munfaṣil" in await sheet.inner_text() and "Ikhfā’" in await sheet.inner_text(), "a verse names the rule of each coloured word", await sheet.inner_text())
    await p.keyboard.press("Escape")
    await p.get_by_role("button", name="Röst, text och betydelse").click()
    await p.get_by_role("radio", name="Alla regler").click()
    await p.wait_for_timeout(100)
    check(len(await p.evaluate(INKS)) > 8, "every rule has its own for who asks", await p.evaluate(INKS))
    await p.get_by_role("radio", name="Inga").click()
    await p.wait_for_timeout(100)
    check(await p.evaluate(INKS) == [], "and none for who wants none")
    await p.reload()
    await is_page(p, 441, "opened again")
    check(await p.evaluate(INKS) == [] and await p.locator(".colour-notes, .mpage-foot").count() == 0, "turned off they stay off")
    check(not p.errors, "no script errors with the colours", p.errors)
    await p.goto(BASE + "/surahs/")
    row = p.get_by_role("button", name="Sura 2, Al-Baqarah")
    check([x for x in ("286 verser", "sida 2") if x in await row.inner_text()] == ["286 verser", "sida 2"], "the list tells verses from pages", await row.inner_text())
    await p.context.close()
    for size in ("390x844", "1440x900"):
        p = await page_at(br, size, "/quran/?page=441&mode=recite")
        await p.get_by_role("button", name="Börja läsa").wait_for()
        await is_page(p, 441, f"{size}: ready to recite")
        check(await p.evaluate(INKS) == [] and await p.locator(".colour-notes:visible, .mpage-foot").count() == 0, "no colour of a rule where green means right", await p.evaluate(INKS))
        await p.context.close()
    p = await page_at(br, "390x844", "/quran/?page=441", {"showTajweed": True})
    await is_page(p, 441, "page 441 for who had turned the colours on")
    check(len(await p.evaluate(INKS)) > 8, "keeps them all", await p.evaluate(INKS))
    await p.context.close()


async def sound(br):
    """A recording that breaks off goes on by itself, from where it was."""
    api = re.compile(r"mp3quran\.net/api")

    async def begin(verse=11, slow=None, files=None):
        net = Net()
        net.reach = 10 * SPAN + 4  # in the middle of verse 11
        net.slow = files or {}
        c = await br.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
        p = await c.new_page()
        p.errors = []
        p.on("pageerror", lambda e: p.errors.append(str(e)[:200]))
        await p.add_init_script("""localStorage.setItem('dugsi:settings:v1',JSON.stringify({lang:'sv'}));
          const home=u=>u.replace(/https:\\/\\/(ljud\\.test|everyayah\\.com\\/data\\/[^/]+)\\//,location.origin+'NET');
          const src=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'src');
          Object.defineProperty(HTMLMediaElement.prototype,'src',{get(){return src.get.call(this)},set(v){src.set.call(this,home(v))}});
          const A=window.Audio;window.decks=[];window.Audio=function(...a){const e=new A(...a);decks.push(e);return e};
          const F=window.fetch;window.fetch=(u,o)=>F(typeof u==='string'?home(u):u,o);
          window.heard=()=>Math.max(0,...decks.filter(d=>!d.paused&&d.duration>1).map(d=>d.currentTime));""".replace("NET", net.path))
        rows = [{"ayah": i + 1, "start_time": i * SPAN * 1000, "end_time": (i + 1) * SPAN * 1000} for i in range(182)]

        async def answer(r):
            if files is not None:
                return await r.abort()  # no timings: he is heard verse by verse
            reads = "/reads" in r.request.url
            if slow and f"surah={slow}&" in r.request.url:
                await p.wait_for_timeout(2500)
            await r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps([{"id": 123, "folder_url": "https://ljud.test/"}] if reads else rows[: 182 if "surah=37&" in r.request.url else 83]))

        await p.route(api, answer)
        await p.goto(BASE + f"/quran/?surah=36&verse={verse}&mode=listen")
        await p.wait_for_selector(".mpage .word")
        return p, net

    lit = "v=>[...document.querySelectorAll('.book style')].some(s=>s.textContent.includes(`36:${v}`))"
    listen = lambda p: p.get_by_role("button", name="Lyssna", exact=True)
    pause = lambda p: p.get_by_role("button", name="Pausa")

    async def silent(p, still=2.5, limit=30):
        """Wait until the sound has stood still; where it stands."""
        far, last, since, end = 0, -1, time.time(), time.time() + limit
        while time.time() < end:
            now = await p.evaluate("Math.max(0,...decks.map(d=>d.currentTime))")
            if abs(now - last) > 0.05:
                last, since = now, time.time()
            far = max(far, now)
            if time.time() - since > still:
                return far
            await p.wait_for_timeout(100)
        return None

    async def goes_on(p, past, limit=20):
        try:
            await p.wait_for_function("t=>heard()>t", arg=past, timeout=limit * 1000)
            return True
        except Exception:
            return False

    async def moment(how):  # the line is cut for a moment
        p, net = await begin()
        await listen(p).click()
        check(await goes_on(p, 10 * SPAN + 1), f"{how}: it plays")
        net.cut(how)
        stood = await silent(p, 1)
        check(stood is not None and stood > 10 * SPAN + 1, f"{how}: it breaks off in the middle of the verse", stood)
        check(await pause(p).count() == 1, f"{how}: it is still listening, not stopped")
        if how == "down":
            await p.wait_for_timeout(34000)  # longer than the browser mends by itself
        if how == "refused":
            await p.wait_for_timeout(6000)
        await p.evaluate("window.low=1e9;setInterval(()=>{const h=heard();if(h)low=Math.min(low,h)},30)")
        if how == "dead":
            net.reach = None  # only a new line will do
        else:
            net.mend()
        check(await goes_on(p, 10 * SPAN + 6, 40), f"{how}: it goes on by itself when the line is back")
        low = await p.evaluate("low")
        check(stood is not None and low > stood - 1.5, f"{how}: from where it broke off, not from the start of the verse", (stood, low))
        await p.wait_for_function(lit, arg=12, timeout=20000)
        check(await pause(p).count() == 1 and await p.get_by_text("Ljudet gick inte att hämta").count() == 0, f"{how}: and reads on to the next verse")
        check(not p.errors, f"{how}: no script errors", p.errors)
        await p.context.close()

    async def gone():  # it is gone for good: say so, and let one press begin again
        p, net = await begin()
        await listen(p).click()
        await goes_on(p, 10 * SPAN + 1)
        net.cut()
        await silent(p, 1)
        since = time.time()
        try:
            await p.get_by_text("Ljudet gick inte att hämta").wait_for(timeout=60000)
            said = True
            print(f"     (after {time.time() - since:.0f} s of silence)")
        except Exception:
            said = False
        check(said and await listen(p).count() == 1, "gone for good: it says so and gives Listen back")
        net.mend()
        await p.wait_for_timeout(3000)
        check(await listen(p).count() == 1, "gone for good: it does not begin by itself after that")
        if await listen(p).count():
            await listen(p).click()
        check(await goes_on(p, 10 * SPAN + 6), "gone for good: one press plays it again")
        await p.context.close()

    async def paused():  # paused while the line is down: it stays paused
        p, net = await begin()
        await listen(p).click()
        await goes_on(p, 10 * SPAN + 1)
        net.cut()
        await silent(p)
        if await pause(p).count():
            await pause(p).click()
        net.mend()
        await p.wait_for_timeout(9000)
        check(await p.evaluate("heard()") == 0 and await listen(p).count() == 1, "paused while the line is down: it stays paused")
        await listen(p).click()
        check(await goes_on(p, 10 * SPAN + 6), "paused while the line is down: and plays when asked to")
        await p.context.close()

    async def other():  # another surah is chosen, and the line breaks before it has come
        p, net = await begin(slow=37)
        await listen(p).click()
        await goes_on(p, 10 * SPAN + 1)
        await silent(p, 1)
        await p.get_by_role("button", name="Sök i Koranen").click()
        await p.get_by_role("button", name="Sura 37, As-Saffat").click()
        await p.wait_for_timeout(200)
        net.cut("refused")
        await p.wait_for_timeout(1000)
        net.mend()
        await p.wait_for_function("()=>[...document.querySelectorAll('.book style')].some(s=>s.textContent.includes('37:'))", timeout=20000)
        await goes_on(p, 1)
        await p.wait_for_timeout(2000)
        now = await p.evaluate("heard()")
        check(0 < now < 15, "another surah, chosen while the line breaks: it begins at its beginning", now)
        await p.context.close()

    async def asleep():  # the line goes silent, and wakes when it has been given up
        p, net = await begin()
        await listen(p).click()
        await goes_on(p, 10 * SPAN + 1)
        await silent(p, 1)
        since = time.time()
        await p.get_by_text("Ljudet gick inte att hämta").wait_for(timeout=200000)
        took = time.time() - since
        check(took < 70, "asleep: it is given up within about a minute", took)
        net.mend()
        await p.wait_for_timeout(5000)
        check(await p.evaluate("heard()") == 0 and await listen(p).count() == 1, "asleep: when the line wakes after that it stays silent", await p.evaluate("heard()"))
        await listen(p).click()
        check(await goes_on(p, 10 * SPAN + 6), "asleep: and plays when asked to")
        await p.context.close()

    async def never():  # nothing comes at all where one begins
        p, net = await begin(verse=30)
        await listen(p).click()
        try:
            await p.get_by_text("Ljudet gick inte att hämta").wait_for(timeout=90000)
            said = True
        except Exception:
            said = False
        check(said and await listen(p).count() == 1, "nothing comes at all: it says so")
        await p.context.close()

    async def slowly(where, verse):  # a verse file that is long on its way, but comes
        p, net = await begin(files={f"0360{verse}": 28})
        await listen(p).click()
        try:
            await p.wait_for_function(lit, arg=13, timeout=60000)
            on = True
        except Exception:
            on = False
        check(on, f"slowly, {where}: it is waited for")
        check(net.asked.count(f"0360{verse}") == 1, f"slowly, {where}: and asked for once", net.asked)
        await p.context.close()

    async def stops():  # a verse file that begins to come and then stops
        p, net = await begin(files={"036012": None})
        await listen(p).click()
        try:
            await p.get_by_text("Ljudet gick inte att hämta").wait_for(timeout=100000)
            said = True
        except Exception:
            said = False
        check(said and await listen(p).count() == 1, "a verse file that stops: it says so", net.asked)
        net.slow = {}
        await listen(p).click()
        try:
            await p.wait_for_function(lit, arg=13, timeout=20000)
            on = True
        except Exception:
            on = False
        check(on, "a verse file that stops: one press plays it again", net.asked)
        await p.context.close()

    async def by_verse():  # verse by verse: one file does not come the first time
        p, net = await begin()
        await p.unroute(api)
        await p.route(api, lambda r: r.abort())
        await p.evaluate("localStorage.clear()")
        missed = []

        async def verse(r):
            if "036012" in r.request.url and (not missed or time.time() - missed[0] < 5):
                missed.append(time.time())
                return await r.abort()
            await r.fulfill(status=200, content_type="audio/wav", body=SILENCE, headers={"Access-Control-Allow-Origin": "*"})

        await p.route(re.compile(r"\.mp3"), verse)
        await p.reload()
        await listen(p).click()
        try:
            await p.wait_for_function(lit, arg=14, timeout=30000)
            on = True
        except Exception:
            on = False
        check(missed and on, "verse by verse: a file that fails is asked for again", len(missed))
        await p.context.close()

    for x in await asyncio.gather(*map(moment, ("down", "refused", "hangs", "dead")), gone(), paused(), by_verse(), other(), asleep(), never(), slowly("at the start", 11), slowly("on the way", 12), stops(), return_exceptions=True):
        check(not isinstance(x, Exception), "sound", str(x)[:400])


async def main():
    parts = sys.argv[1:] or ["use", "paper", "colours", "sound", "pages:390x844", "pages:1440x900", "pages:390x844:large"]
    want = json.loads(subprocess.run(["node", "--import", "tsx", "scripts/browser/pages.mts"], cwd=ROOT, capture_output=True, check=True).stdout) if any(x.startswith("pages") for x in parts) else None
    async with async_playwright() as pw:
        br = await pw.chromium.launch(channel="chrome", args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
        for part in parts:
            try:
                if part == "use":
                    await use(br)
                elif part in ("paper", "colours", "sound"):
                    await {"paper": paper, "colours": colours, "sound": sound}[part](br)
                else:
                    _, *x = part.split(":")
                    await pages(br, want, x[0] if x else "390x844", "large" in x)
            except Exception as e:
                check(False, part, str(e)[:500])
        try:
            await asyncio.wait_for(br.close(), 5)
        except Exception:
            pass
    print(f"{len(bad)} wrong" if bad else "all right", flush=True)
    sys.exit(1 if bad else 0)


asyncio.run(main())
