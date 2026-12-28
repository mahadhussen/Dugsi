#!/usr/bin/env python3
"""The Quran as a book, on the screen itself: what the unit tests cannot see.

    npm run build
    python3 scripts/browser/book.py [part ...]

Needs Playwright for Python and Chrome. Serves out/ by itself. Parts:
  pages[:WxH][:large]   every one of the 604 pages: the right words, on the right
                        line, from right to left, inside the frame
  use                   turning, places, listening, the verse sheet, reciting
"""
import asyncio, functools, http.server, io, json, pathlib, re, subprocess, sys, threading, wave
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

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
    c = await br.new_context(viewport={"width": w, "height": h}, has_touch=w < 1024, is_mobile=w < 1024, reduced_motion="reduce", **more)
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
    check(size >= 36 and await p.locator(".book-meaning").count() == 0, "larger text, and the page without its meaning", size)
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
    await is_page(p, 440, "one can look back while he reads")
    await p.get_by_role("button", name="Pausa").click()
    check(await p.get_by_role("button", name="Lyssna", exact=True).count() == 1, "Pause gives Listen back")
    await p.get_by_role("button", name="Läs själv").click()
    await p.get_by_role("button", name="Börja läsa").wait_for()
    check(True, "Recite is one tap away")
    check(not p.errors, "no script errors while listening", p.errors)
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

    # --- learning by heart, and the microphone
    c = await br.new_context(viewport={"width": 390, "height": 844}, permissions=["microphone"], reduced_motion="reduce")
    p = await c.new_page()
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)[:200]))
    await p.add_init_script("""localStorage.setItem('dugsi:settings:v1',JSON.stringify({lang:'sv',quranModel:false}));
      window.webkitSpeechRecognition=class{start(){setTimeout(()=>this.onstart?.(),10)}stop(){setTimeout(()=>this.onend?.(),10)}abort(){this.stop()}addEventListener(){}}""")
    await p.goto(BASE + "/quran/?surah=112&mode=recite")
    await p.get_by_role("button", name="Röst, text och betydelse").click()
    await p.get_by_role("radio", name="Alla").click()
    await p.get_by_role("button", name="Klar").click()
    hidden = await p.locator(".word-mask").count()
    await p.locator(".word-mask").first.click()
    check(hidden > 10 and await p.locator(".word-mask").count() == hidden - 1, "a hidden word is shown when pressed", hidden)
    check(await p.get_by_role("dialog").count() == 0, "and does not open the sheet")
    await p.get_by_role("button", name="Börja läsa").click()
    done = p.get_by_role("button", name="Klar")
    await done.wait_for()
    check(await p.get_by_role("button", name="Sök i Koranen").is_disabled(), "nothing else opens while the microphone is on")
    await p.locator("[data-sv] .word:not(.word-mask)").last.click()
    check(await p.get_by_role("dialog").count() == 0, "and a word does not open its verse")
    await done.click()
    await p.get_by_role("alert").filter(has_text="Vi hörde ingen läsning").wait_for(timeout=20000)
    check(True, "silence is said to be silence")
    check(not errors, "no script errors while reciting", errors)
    await c.close()


async def main():
    parts = sys.argv[1:] or ["use", "pages:390x844", "pages:1440x900", "pages:390x844:large"]
    want = json.loads(subprocess.run(["node", "--import", "tsx", "scripts/browser/pages.mts"], cwd=ROOT, capture_output=True, check=True).stdout) if any(x.startswith("pages") for x in parts) else None
    async with async_playwright() as pw:
        br = await pw.chromium.launch(channel="chrome", args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
        for part in parts:
            try:
                if part == "use":
                    await use(br)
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
