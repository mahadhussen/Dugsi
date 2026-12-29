// The page turns as paper does: the leaf folds over, its back is seen, and the
// next page lies underneath. This only paints. It works on copies of the pages
// that lie above the real ones for as long as the turn lasts, so where the
// reader is never waits for it. Only transforms move, which any phone can do.

import { pose, type Spine } from "./quran/leaf";

/** A page as it stood on the screen. */
export interface Still {
  el: HTMLElement;
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Turning {
  /** 0 is before the turn, 1 is after. */
  at(progress: number): void;
  /** On its own from where it is to 0 or 1. */
  run(to: 0 | 1, easing?: "press" | "release"): Promise<void>;
  end(): void;
}

const WHOLE_MS = 620;

/** The pages in a box, copied. */
export function stills(box: HTMLElement): Still[] {
  return [...box.querySelectorAll<HTMLElement>(".mpage")].map((page) => {
    const r = page.getBoundingClientRect();
    const el = page.cloneNode(true) as HTMLElement;
    // A picture of the page, not a second page to be found or focused.
    for (const x of [el, ...el.querySelectorAll<HTMLElement>("[data-sv], [data-page], [tabindex]")]) for (const a of ["data-sv", "data-page", "tabindex"]) x.removeAttribute(a);
    const border = getComputedStyle(page);
    Object.assign(el.style, { position: "absolute", width: `${r.width}px`, height: `${r.height}px`, minHeight: "0", maxWidth: "none", margin: "0", borderLeftWidth: border.borderLeftWidth, borderRightWidth: border.borderRightWidth });
    return { el, left: r.left, top: r.top, width: r.width, height: r.height };
  });
}

const div = (css: Partial<CSSStyleDeclaration>, ...kids: Node[]) => {
  const el = document.createElement("div");
  Object.assign(el.style, { position: "absolute" }, css);
  el.append(...kids);
  return el;
};
const px = (n: number) => `${n.toFixed(2)}px`;

/**
 * Set a turn up. `before` and `after` are the pages that lie open, from the
 * right; `way` 1 is onwards. `view` is what the bars leave of the screen.
 */
export function turning(stage: HTMLElement, before: Still[], after: Still[], way: 1 | -1, view: { top: number; bottom: number }): Turning {
  const two = after.length === 2;
  // Onwards the leaf on the left goes over to the right. Backwards two pages
  // are that seen in a mirror; with one page it is the same leaf coming back.
  const spine: Spine = two && way === -1 ? -1 : 1;
  const back = way === -1 && !two;
  const slot = (i: number) => {
    const [a, b] = [before[i], after[i]];
    const top = Math.max(view.top, Math.min(a.top, b.top));
    return { x: b.left, y: top, w: b.width, h: Math.max(1, Math.min(view.bottom, Math.max(a.top + a.height, b.top + b.height)) - top) };
  };
  const pane = (p: Still, s: ReturnType<typeof slot>, copy = false) => {
    const el = copy ? (p.el.cloneNode(true) as HTMLElement) : p.el;
    Object.assign(el.style, { left: px(p.left - s.x), top: px(p.top - s.y) });
    return div({ left: "0", top: "0", width: px(s.w), height: px(s.h), overflow: "hidden", background: "rgb(var(--c-paper))" }, el);
  };
  const lay = (el: HTMLElement, s: ReturnType<typeof slot>) => Object.assign(el.style, { left: px(s.x), top: px(s.y) });

  const own = two && way === 1 ? 1 : 0;
  const leaf = slot(own);
  const { w, h } = leaf;
  const far = 2.4 * (w + h);

  // Underneath: what is seen as the leaf leaves, and what it comes to lie on.
  const shadow = div({ left: px(spine === 1 ? -w * 0.22 : 0), top: px(-far / 2), width: px(w * 0.22), height: px(far), transformOrigin: `${spine === 1 ? px(w * 0.22) : "0"} 50%`, background: `linear-gradient(to ${spine === 1 ? "left" : "right"}, rgb(0 0 0 / .3), rgb(0 0 0 / 0))` });
  const under = pane(back ? before[0] : after[own], leaf);
  under.append(shadow);
  lay(under, leaf);
  const layers: HTMLElement[] = [under];
  if (two) {
    const s = slot(1 - own);
    const other = pane(before[1 - own], s);
    lay(other, s);
    layers.push(other);
  }

  // The leaf: its front, cut off at the fold, and its back beyond it.
  const front = pane(back ? after[0] : before[own], leaf, back);
  const reverse = two ? pane(after[1 - own], { ...slot(1 - own), w, h }) : div({ left: "0", top: "0", width: px(w), height: px(h), overflow: "hidden", background: "rgb(var(--c-paper))" });
  if (!two) {
    // Thin paper: the print shows through a little, the wrong way round.
    const ghost = pane(back ? after[0] : before[0], leaf, true);
    Object.assign(ghost.style, { transform: "scaleX(-1)", opacity: "0.09", background: "none" });
    reverse.append(ghost);
  }
  const shade = div({ left: px(spine === 1 ? 0 : -w * 0.5), top: px(-far / 2), width: px(w * 0.5), height: px(far), transformOrigin: `${spine === 1 ? "0" : "100%"} 50%`, background: `linear-gradient(to ${spine === 1 ? "right" : "left"}, rgb(0 0 0 / .26), rgb(255 255 255 / .1) 22%, rgb(0 0 0 / .07) 55%, rgb(0 0 0 / 0))` });
  reverse.append(shade);
  Object.assign(reverse.style, { transformOrigin: "0 0", boxShadow: "0 0 26px rgb(0 0 0 / .3)", willChange: "transform" });
  const inner = () => div({ left: spine === 1 ? "0" : px(far), top: px(far / 2), width: px(w), height: px(h), transformOrigin: "0 0", willChange: "transform" });
  const cut = (kid: HTMLElement) => div({ left: spine === 1 ? "0" : px(-far), top: px(-far / 2), width: px(far), height: px(far), overflow: "hidden", transformOrigin: `${spine === 1 ? "0" : "100%"} 50%`, willChange: "transform" }, kid);
  const flat = inner();
  flat.append(front);
  const folded = inner();
  folded.append(reverse);
  const cuts = [cut(flat), cut(folded)];
  const paper = div({ width: px(w), height: px(h) }, ...cuts);
  lay(paper, leaf);
  layers.push(paper);

  // The leaf stays under the bars, however far its corner reaches.
  stage.style.clipPath = `inset(${px(view.top)} 0 ${px(Math.max(0, window.innerHeight - view.bottom))} 0)`;
  stage.replaceChildren(...layers);
  let now = 0;
  let raf = 0;
  let settle: (() => void) | null = null;
  const at = (progress: number) => {
    now = Math.max(0, Math.min(1, progress));
    const t = back ? 1 - now : now;
    const p = pose(t, w, h, spine);
    const fold = `translate(${px(p.x)},${px(p.y)}) rotate(${p.lean.toFixed(5)}rad)`;
    const unfold = `rotate(${(-p.lean).toFixed(5)}rad) translate(${px(-p.x)},${px(-p.y)})`;
    for (const c of cuts) c.style.transform = fold;
    flat.style.transform = folded.style.transform = unfold;
    reverse.style.transform = `translate(${px(p.bx)},${px(p.by)}) rotate(${(2 * p.lean).toFixed(5)}rad)`;
    const [c, s] = [Math.cos(2 * p.lean), Math.sin(2 * p.lean)];
    const [dx, dy] = [p.x - p.bx, p.y - p.by];
    shade.style.transform = `translate(${px(c * dx + s * dy)},${px(-s * dx + c * dy)}) rotate(${(-p.lean).toFixed(5)}rad)`;
    shadow.style.transform = fold;
    const lifted = Math.sin(Math.PI * t);
    shade.style.opacity = shadow.style.opacity = Math.min(1, lifted * 1.6).toFixed(3);
  };
  const end = () => {
    cancelAnimationFrame(raf);
    if (layers[0].parentNode === stage) stage.replaceChildren();
    settle?.();
    settle = null;
  };
  at(0);
  return {
    at,
    end,
    run: (to, easing = "press") =>
      new Promise((done) => {
        settle = done;
        const from = now;
        const ms = Math.max(180, WHOLE_MS * Math.abs(to - from));
        const began = performance.now();
        const step = (time: number) => {
          const x = Math.max(0, Math.min(1, (time - began) / ms));
          at(from + (to - from) * (easing === "press" ? x * x * (3 - 2 * x) : 1 - (1 - x) ** 3));
          if (x < 1) raf = requestAnimationFrame(step);
          else end();
        };
        raf = requestAnimationFrame(step);
      }),
  };
}
