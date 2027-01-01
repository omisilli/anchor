/*
 * anchor — scrolling to a place on the page, from markup.
 *
 *   <a href="#contact" data-pg-anchor>Contact</a>
 *   <div data-pg-anchor="#products">…a whole card…</div>
 *   <button data-pg-anchor="top" data-pg-anchor-visible="false">↑</button>
 *
 * data-pg-anchor is the target: "#id", "top" or "bottom". On a link it may
 * be left empty — the target is then the link's own #hash, on this page.
 *
 * Options, on the element or anywhere above it (the nearest wins):
 *   data-pg-anchor-hash       "true" writes #id to the address bar, a step
 *                             in the history each time — Back goes back
 *                             through them; "replace" writes it in place of
 *                             the address — no step, Back leaves the page;
 *                             "false", the default, leaves the address as
 *                             it is
 *
 * The glide is CSS, so it changes per screen size (index.css):
 *   --pg-anchor-duration      a time. Default 1200ms; 0s is a jump
 *   --pg-anchor-easing        linear, ease…, cubic-bezier(…). Default: the
 *                             curve below, Lenis's own
 *
 * When it scrolls: --pg-anchor-when on the element or above (index.css) —
 * "always" (default); "passed", only back up to a section the reader has
 * scrolled past — a tab bar's "start of the new tab" — never down; "never".
 * A CSS variable, so it changes per screen size.
 *
 * Where a section lands: below the page's scroll-padding-top, its own
 * scroll-margin-top and --pg-anchor-edge (index.css) — a fixed header is
 * cleared with those, per screen size through media queries.
 *
 * The glide runs frame by frame, in both modes; the
 * user's wheel, touch or keys stop it, and with reduced motion asked for it
 * is a jump. Should the page grow above the section meanwhile, the glide
 * follows it to where it is now. On a page with Lenis, hand Lenis in with setAnchorScroller.
 *
 * Showing: an element with data-pg-anchor-visible (write "false" to start)
 * turns "true" once the page has scrolled --pg-anchor-show-after. With
 * data-pg-anchor-progress too, it gets --pg-anchor-progress, 0 to 1: how far
 * the page has scrolled from where it showed to the end — index.css draws
 * it as a ring round the element, filling as the page goes. It also
 * keeps clear of data-pg-anchor-avoid areas, unless its --pg-anchor-avoid
 * is "none" (per screen size, in a media query):
 *   data-pg-anchor-avoid          it steps out of the way — up when it sits
 *                                 in the lower half of the screen, down in
 *                                 the upper — keeping --pg-anchor-avoid-space
 *   data-pg-anchor-avoid="hide"   it passes under: the part the area covers
 *                                 is cut off; wholly under, it gets
 *                                 data-pg-anchor-covered="true"
 *
 * On a reload halfway down, early.js (in <head>) shows them from the first
 * frame, as they were when the page was left — noted here on pagehide; they
 * are measured again once the page has loaded.
 *
 * Spy: in a data-pg-anchor-spy menu, the links whose section has reached
 * the landing line get data-pg-anchor-current="true" and
 * aria-current="location"; the menu gets --pg-anchor-current-left / -top /
 * -width / -height, for a marker that slides under the current link.
 *
 * Strip: a data-pg-anchor-strip row that scrolls sideways (tabs, chips, a
 * spy menu) keeps its current item in view — the one marked aria-current,
 * aria-selected="true" or aria-expanded="true" — and, if none is marked,
 * the one clicked. --pg-anchor-strip: center (default; at the ends it
 * simply stops), start, end or none; --pg-anchor-strip-duration and
 * --pg-anchor-strip-easing for the slide. Only the row moves, never the
 * page. On load the current item is put in view at once.
 *
 * Stay: inside a data-pg-anchor-stay box (an accordion), the item clicked
 * keeps its place on the screen while the page above it changes — an
 * answer closing above the question just opened, however it animates. The
 * page scrolls by what the item would have moved, frame by frame, until it
 * has been still a while; the user's wheel, touch or keys stop it.
 * --pg-anchor-stay: none turns it off, per screen size.
 *
 * A <p> or <div> with data-pg-anchor is made reachable: tabindex="0",
 * role="link", and Enter.
 */

const ATTR = "data-pg-anchor";
const HASH = "data-pg-anchor-hash";
const VISIBLE = "data-pg-anchor-visible";
const PROGRESS = "data-pg-anchor-progress";
const AVOID = "data-pg-anchor-avoid";
const SPY = "data-pg-anchor-spy";
const CURRENT = "data-pg-anchor-current";
const COVERED = "data-pg-anchor-covered";
const STRIP = "data-pg-anchor-strip";
const STAY = "data-pg-anchor-stay";
const EARLY = "data-pg-anchor-early";
const EARLY_PROGRESS = "--pg-anchor-early-progress";
/* What early.js reads on a reload: per address, whether the floating
   elements were showing as the page was left. */
const EARLY_STORE = "pg-anchor-early";
const LIFT = "--pg-anchor-lift";
const CLIP = "--pg-anchor-clip";

const DEFAULT_DURATION = 1200;
const DEFAULT_SHOW_AFTER = 400;
const DEFAULT_STRIP_DURATION = 500;
/* After a handed-in scroller has had its time, in ms. */
const SETTLE = 300;

/* What a strip keeps in view: an item marked as the current one. */
const MARKED = '[aria-current]:not([aria-current="false"]), [aria-selected="true"], [aria-expanded="true"]';
/* What a click in a strip lands on, when nothing is marked. */
const ITEM = "a, button, [role='tab'], [tabindex], [data-pg-anchor]";

/* Lenis's own curve: off fast, then a long soft landing. */
export const anchorEasing = (t: number): number => Math.min(1, 1.001 - Math.pow(2, -10 * t));

/* What moves the page to `top` (px) over `duration` (ms; 0 is a jump), on
   `easing` — the element's --pg-anchor-easing. */
export type AnchorScroller = (top: number, duration: number, easing: (t: number) => number) => void;

let scroller: AnchorScroller | null = null;

/*
 * With Lenis, hand it in; null goes back to the built-in glide.
 *
 *   setAnchorScroller((top, ms, easing) =>
 *       lenis.scrollTo(top, ms ? { duration: ms / 1000, easing } : { immediate: true }));
 */
export function setAnchorScroller(next: AnchorScroller | null): void {
    stopGlide();
    scroller = next;
}

function px(value: string): number {
    const n = Number.parseFloat(value);
    return Number.isFinite(n) ? n : 0;
}

function maxScroll(): number {
    return Math.max(0, document.documentElement.scrollHeight - innerHeight);
}

function option(el: Element, attr: string): string | null {
    return el.closest(`[${attr}]`)?.getAttribute(attr) ?? null;
}

/* A keyword CSS variable: one of `values`, else the first of them. */
function keyword<T extends string>(el: Element, name: string, values: readonly T[]): T {
    const raw = getComputedStyle(el).getPropertyValue(name).trim();
    return (values as readonly string[]).includes(raw) ? (raw as T) : values[0];
}

function reducedMotion(): boolean {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/* ---------- The glide ---------- */

let glide = 0;
const STOPPERS = ["wheel", "touchstart", "keydown", "pointerdown"] as const;

function stopGlide(): void {
    if (!glide) return;
    cancelAnimationFrame(glide);
    glide = 0;
    STOPPERS.forEach((type) => removeEventListener(type, stopGlide));
}

/* Where the glide is going, measured now; null when it cannot be. */
type Where = () => number | null;

/* The page may grow or shrink above the section while the glide is on its way
   there — a picture without a size, a list just fetched. `where` is asked
   again then, and only then: measured on every frame, a sticky target would
   run ahead of the scroll that moves it. */
function tracking(top: number, where?: Where): () => number {
    const height = (): number => document.documentElement.scrollHeight;
    let to = top;
    let was = height();
    return () => {
        const is = height();
        if (is !== was) {
            was = is;
            to = where?.() ?? to;
        }
        return to;
    };
}

function run(step: (now: number) => boolean): void {
    const frame = (now: number): void => {
        if (step(now)) glide = requestAnimationFrame(frame);
        else stopGlide();
    };
    STOPPERS.forEach((type) => addEventListener(type, stopGlide, { passive: true }));
    glide = requestAnimationFrame(frame);
}

function glideTo(top: number, duration: number, easing: (t: number) => number, where?: Where): void {
    stopGlide();
    const from = scrollY;
    // "instant" on every step: a page-wide scroll-behavior: smooth would
    // otherwise turn each one into a smooth scroll of its own.
    if (duration <= 0 || Math.abs(top - from) < 1) {
        scrollTo({ top, behavior: "instant" });
        return;
    }
    const start = performance.now();
    const target = tracking(top, where);
    run((now) => {
        const t = Math.min(1, (now - start) / duration);
        const to = target();
        scrollTo({ top: from + (to - from) * easing(t), behavior: "instant" });
        return t < 1;
    });
}

/* The same through the scroller handed in. It was told one place: when the
   section moves, it is sent on to the new one, over the time that is left
   and on what is left of the same curve. */
function handOver(send: AnchorScroller, top: number, duration: number, easing: (t: number) => number, where: Where): void {
    stopGlide();
    send(top, duration, easing);
    if (duration <= 0) return;
    const start = performance.now();
    const target = tracking(top, where);
    let to = top;
    let moved = false;
    run((now) => {
        const t = Math.min(1, (now - start) / duration);
        const next = target();
        if (Math.abs(next - to) >= 1) {
            to = next;
            moved = true;
            const done = easing(t);
            if (t < 1 && done < 1) send(to, duration * (1 - t), (u) => (easing(t + (1 - t) * u) - done) / (1 - done));
        }
        // A little past the end: the scroller's own last frame has come.
        if (now - start < duration + SETTLE) return true;
        // Lenis hears of a longer page 250ms late, and stops at the old end.
        if (moved && Math.abs(scrollY - to) >= 1) send(to, SETTLE, easing);
        return false;
    });
}

/* ---------- Targets ---------- */

function isLink(el: Element): el is HTMLAnchorElement {
    return el instanceof HTMLAnchorElement && el.hasAttribute("href");
}

function targetOf(el: Element): string {
    const value = el.getAttribute(ATTR);
    // JSX writes a bare data-pg-anchor as "true": same as empty.
    if (value && value !== "true") return value;
    // An empty value on a link: its #hash — but only for this page.
    if (isLink(el) && el.host === location.host && el.pathname === location.pathname) return el.hash;
    return "";
}

function sectionOf(target: string): HTMLElement | null {
    if (!target.startsWith("#") || target.length < 2) return null;
    return document.getElementById(decodeURIComponent(target.slice(1)));
}

/* --pg-anchor-edge where `from` stands. */
const edgeOf = (from: Element): number => px(getComputedStyle(from).getPropertyValue("--pg-anchor-edge"));

/* How far below the screen's top a section lands — the spy's line too.
   `edge`: --pg-anchor-edge of the link. */
function clearance(section: Element, edge: number): number {
    return px(getComputedStyle(document.documentElement).scrollPaddingTop) + px(getComputedStyle(section).scrollMarginTop) + edge;
}

function destination(target: string, edge: number): number | null {
    if (target === "top") return 0;
    if (target === "bottom") return maxScroll();
    const section = sectionOf(target);
    if (!section) return null;
    const top = section.getBoundingClientRect().top + scrollY - clearance(section, edge);
    return Math.min(Math.max(0, Math.round(top)), maxScroll());
}

/* A <time> variable, in ms. index.css registers them, so the browser hands
   them back resolved — in seconds; ms is read too. Reduced motion: 0. */
function timeOf(el: Element, name: string, fallback: number): number {
    if (reducedMotion()) return 0;
    const raw = getComputedStyle(el).getPropertyValue(name).trim();
    const n = Number.parseFloat(raw);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(0, raw.endsWith("ms") ? n : n * 1000);
}

const WHEN = ["always", "passed", "never"] as const;

/* What a click asks for, read off the element clicked as it is clicked:
   a frame later, when the page is measured, it may be gone — a copy in a
   menu the same click closed or wrote again (fit-more-nav's "More"), and
   a gone element has no CSS to read. */
type Ask = {
    when: (typeof WHEN)[number];
    write: string | null;
    duration: number;
    easing: (t: number) => number;
    edge: number;
};
function askOf(el: Element): Ask {
    return {
        when: keyword(el, "--pg-anchor-when", WHEN),
        write: option(el, HASH),
        duration: timeOf(el, "--pg-anchor-duration", DEFAULT_DURATION),
        easing: easingOf(el, "--pg-anchor-easing"),
        edge: edgeOf(el),
    };
}

function go(ask: Ask, target: string, byKeyboard: boolean): void {
    const top = destination(target, ask.edge);
    if (top === null) return;

    // A section writes its #id; top and bottom clear the hash — whether or
    // not the page then moves. "true" adds a step to the history, "replace"
    // writes over the address — keeping the history's state, which a
    // router (Next) keeps there.
    const write = ask.write;
    if (write === "true" || write === "replace") {
        const hash = target.startsWith("#") ? target : "";
        const url = hash || location.pathname + location.search;
        if (location.hash !== hash) {
            if (write === "replace") history.replaceState(history.state, "", url);
            else history.pushState(null, "", url);
        }
    }

    // "passed": back up to a section scrolled past, never down to one ahead.
    const when = ask.when;
    if (when === "never" || (when === "passed" && top >= scrollY - 1)) return;

    // A question still kept in place would pull the page back from here.
    stopStay();

    // Closed on the way, a section has no place to be measured at: the glide
    // keeps the one it had.
    const where = (): number | null => {
        const gone = target.startsWith("#") && !sectionOf(target)?.getClientRects().length;
        return gone ? null : destination(target, ask.edge);
    };
    if (scroller) handOver(scroller, top, ask.duration, ask.easing, where);
    else glideTo(top, ask.duration, ask.easing, where);

    // From the keyboard, Tab carries on from the section, as a real jump
    // would; focus without a scroll of its own, the glide is doing that.
    // Not for "passed": that brings the reader back to the start of what
    // they are reading, it is no jump — focus stays on the tab pressed.
    const section = sectionOf(target);
    if (byKeyboard && section && when === "always") {
        if (!section.hasAttribute("tabindex")) section.setAttribute("tabindex", "-1");
        section.focus({ preventScroll: true });
    }
}

/* ---------- Reachable from the keyboard ---------- */

function isNative(el: Element): boolean {
    return isLink(el) || el instanceof HTMLButtonElement;
}

function reachable(el: Element): void {
    if (isNative(el)) return;
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "0");
    if (!el.hasAttribute("role")) el.setAttribute("role", "link");
}

/* ---------- Showing, stepping aside, spying ---------- */

function write(el: Element, attr: string, value: string | null): void {
    if (el.getAttribute(attr) === value) return;
    if (value === null) el.removeAttribute(attr);
    else el.setAttribute(attr, value);
}

function writeVar(el: HTMLElement, name: string, value: string): void {
    if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value);
}

/* holding: early.js showed it on a reload and the page has not loaded yet —
   the browser may not have put the scroll back, so a "not yet" is not
   believed; it stays as early.js drew it. */
/* Where it stands now: showing or not, and how far round its ring is —
   from where it showed (0) to the end of the page (1). */
function measure(el: HTMLElement): { shown: boolean; done: number } {
    const raw = getComputedStyle(el).getPropertyValue("--pg-anchor-show-after");
    const after = raw.trim() ? px(raw) : DEFAULT_SHOW_AFTER;
    const end = maxScroll();
    const done = end > after ? Math.min(1, Math.max(0, (scrollY - after) / (end - after))) : 1;
    return { shown: scrollY >= after, done };
}

function show(el: HTMLElement, holding = false): void {
    const { shown, done } = measure(el);
    if (holding && !shown) return;
    write(el, VISIBLE, String(shown));
    if (el.hasAttribute(PROGRESS)) writeVar(el, "--pg-anchor-progress", done.toFixed(4));
}

function stepAside(el: HTMLElement, all: Element[]): void {
    // "none", for this screen size: no stepping aside, no passing under.
    const avoids = keyword(el, "--pg-anchor-avoid", ["auto", "none"] as const) === "auto";
    const areas = all.filter((area) => area.getAttribute(AVOID) !== "hide");
    const under = all.filter((area) => area.getAttribute(AVOID) === "hide");
    const rect = el.getBoundingClientRect();
    let lift = 0;
    let clipTop = 0;
    let clipBottom = 0;

    if (all.length && avoids) {
        // Where it sits without the lift it has now.
        const now = px(el.style.getPropertyValue(LIFT));
        const top = rect.top + now;
        const bottom = rect.bottom + now;
        const space = px(getComputedStyle(el).getPropertyValue("--pg-anchor-avoid-space"));
        const up = (top + bottom) / 2 > innerHeight / 2;

        // Areas can sit back to back: keep stepping until clear of all.
        for (let pass = 0; pass <= areas.length; pass++) {
            let moved = false;
            for (const area of areas) {
                const a = area.getBoundingClientRect();
                if (!a.width || !a.height || a.right <= rect.left || a.left >= rect.right) continue;
                if (bottom - lift <= a.top - space || top - lift >= a.bottom + space) continue;
                lift = up ? Math.max(lift, bottom - (a.top - space)) : Math.min(lift, top - (a.bottom + space));
                moved = true;
            }
            if (!moved) break;
        }

        // An area taller than the screen cannot be stepped around: stay on
        // screen, over it, rather than leave the screen.
        if (top - lift < 0 || bottom - lift > innerHeight) lift = 0;

        // "hide" areas: pass under them — the part they cover is cut off,
        // so the element goes in at one edge and comes out at the other.
        const at = { top: top - lift, bottom: bottom - lift };
        for (const area of under) {
            const a = area.getBoundingClientRect();
            if (!a.width || !a.height || a.right <= rect.left || a.left >= rect.right) continue;
            if (a.bottom <= at.top || a.top >= at.bottom) continue;
            if (a.top <= at.top) clipTop = Math.max(clipTop, Math.min(a.bottom, at.bottom) - at.top);
            if (a.bottom >= at.bottom) clipBottom = Math.max(clipBottom, at.bottom - Math.max(a.top, at.top));
        }
    }

    writeVar(el, LIFT, lift ? `${Math.round(lift)}px` : "0px");

    // Wide side insets keep the shadow on the sides that are not covered.
    const cutTop = Math.round(clipTop);
    const cutBottom = Math.round(clipBottom);
    const covered = cutTop + cutBottom >= Math.round(rect.height);
    writeVar(el, CLIP, cutTop || cutBottom ? `inset(${cutTop}px -100vmax ${cutBottom}px -100vmax)` : "none");
    write(el, COVERED, String(covered));
}

function spy(menu: HTMLElement): void {
    const links = [...menu.querySelectorAll(`[${ATTR}]`)];
    const atBottom = scrollY >= maxScroll() - 1;
    let current: HTMLElement | null = null;
    let best = -Infinity;

    for (const link of links) {
        const section = sectionOf(targetOf(link));
        if (!section) continue;
        const top = section.getBoundingClientRect().top - clearance(section, edgeOf(link));
        // Reached the landing line (a pixel's slack for rounding) — or, at
        // the very bottom, simply on screen: the last sections can never
        // climb that far.
        const reached = top <= 1 || (atBottom && top < innerHeight);
        if (reached && top > best) {
            best = top;
            current = section;
        }
    }

    let marker: Element | null = null;
    for (const link of links) {
        const on = current !== null && sectionOf(targetOf(link)) === current;
        write(link, CURRENT, String(on));
        write(link, "aria-current", on ? "location" : null);
        if (on && !marker) marker = link;
    }

    // Where the current link sits inside the menu, for a sliding marker.
    if (marker) {
        const m = menu.getBoundingClientRect();
        const r = marker.getBoundingClientRect();
        writeVar(menu, "--pg-anchor-current-left", `${Math.round(r.left - m.left - menu.clientLeft + menu.scrollLeft)}px`);
        writeVar(menu, "--pg-anchor-current-top", `${Math.round(r.top - m.top - menu.clientTop + menu.scrollTop)}px`);
        writeVar(menu, "--pg-anchor-current-width", `${Math.round(r.width)}px`);
        writeVar(menu, "--pg-anchor-current-height", `${Math.round(r.height)}px`);
    } else {
        writeVar(menu, "--pg-anchor-current-width", "0px");
        writeVar(menu, "--pg-anchor-current-height", "0px");
    }
}

/* ---------- Staying in place ---------- */

/* Still this many frames in a row: whatever moved it has settled. Long
   enough to outlast a short transition-delay before anything moves. */
const STILL_FRAMES = 20;
const STAY_LIMIT = 3000;

let stopStay = (): void => {};

/* Keep `el` where it is on screen: scroll by whatever it drifts. */
function stay(el: Element): void {
    stopStay();
    const at = el.getBoundingClientRect().top;
    const start = performance.now();
    let was = at;
    let still = 0;
    let frame = 0;
    const user = ["wheel", "touchstart", "keydown"] as const;
    const stop = (): void => {
        cancelAnimationFrame(frame);
        user.forEach((type) => removeEventListener(type, stop));
        stopStay = () => {};
    };
    const step = (now: number): void => {
        if (!el.isConnected) return stop();
        const place = el.getBoundingClientRect().top;
        const top = Math.min(Math.max(0, scrollY + place - at), maxScroll());
        // At an end of the page it cannot be put back: still, once it has
        // stopped moving itself.
        const stuck = Math.abs(top - scrollY) < 0.5;
        if (stuck && Math.abs(place - was) < 0.5) {
            still++;
        } else {
            still = 0;
            if (!stuck) (scroller ?? glideTo)(top, 0, anchorEasing);
        }
        was = place;
        if (still >= STILL_FRAMES || now - start > STAY_LIMIT) stop();
        else frame = requestAnimationFrame(step);
    };
    user.forEach((type) => addEventListener(type, stop, { passive: true }));
    stopStay = stop;
    frame = requestAnimationFrame(step);
}

/* ---------- Strips ---------- */

/* CSS easing keywords and cubic-bezier(), as the browser reads them. */
const KEYWORDS: Record<string, [number, number, number, number]> = {
    ease: [0.25, 0.1, 0.25, 1],
    "ease-in": [0.42, 0, 1, 1],
    "ease-out": [0, 0, 0.58, 1],
    "ease-in-out": [0.42, 0, 0.58, 1],
};

function bezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
    const at = (a: number, b: number, t: number): number => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
    return (x) => {
        if (x <= 0) return 0;
        if (x >= 1) return 1;
        // The curve's t for this x, by halving: monotonic in x for 0 ≤ x1, x2 ≤ 1.
        let lo = 0;
        let hi = 1;
        for (let i = 0; i < 24; i++) {
            const mid = (lo + hi) / 2;
            if (at(x1, x2, mid) < x) lo = mid;
            else hi = mid;
        }
        return at(y1, y2, (lo + hi) / 2);
    };
}

/* --pg-anchor-easing, --pg-anchor-strip-easing: linear, ease, ease-in,
   ease-out, ease-in-out or cubic-bezier(…). Anything else, or nothing:
   anchorEasing, Lenis's curve. */
function easingOf(el: Element, name: string): (t: number) => number {
    const raw = getComputedStyle(el).getPropertyValue(name).trim().toLowerCase();
    if (raw === "linear") return (t) => t;
    if (KEYWORDS[raw]) return bezier(...KEYWORDS[raw]);
    const m = raw.match(/^cubic-bezier\(([^)]+)\)$/);
    const n = m ? m[1].split(",").map(Number) : [];
    if (n.length === 4 && n.every(Number.isFinite) && n[0] >= 0 && n[0] <= 1 && n[2] >= 0 && n[2] <= 1) {
        return bezier(n[0], n[1], n[2], n[3]);
    }
    return anchorEasing;
}


type Strip = { item: Element | null | undefined; width: number; frame: number; stop: () => void };
const strips = new WeakMap<HTMLElement, Strip>();

function stripOf(el: HTMLElement): Strip {
    let s = strips.get(el);
    if (!s) {
        s = { item: undefined, width: 0, frame: 0, stop: () => {} };
        strips.set(el, s);
    }
    return s;
}

/* Where the row's scroll would put `item` as --pg-anchor-strip asks. */
function stripLeft(strip: HTMLElement, item: Element): number | null {
    const align = keyword(strip, "--pg-anchor-strip", ["center", "start", "end", "none"] as const);
    if (align === "none") return null;
    const css = getComputedStyle(strip);
    const rtl = css.direction === "rtl";
    const box = strip.getBoundingClientRect();
    const r = item.getBoundingClientRect();
    const left = box.left + strip.clientLeft;
    const right = left + strip.clientWidth;
    const padLeft = px(css.scrollPaddingLeft);
    const padRight = px(css.scrollPaddingRight);
    const atLeft = (align === "start") !== rtl;

    let delta: number;
    if (align === "center") delta = r.left + r.width / 2 - (left + strip.clientWidth / 2);
    else if (atLeft) delta = r.left - (left + padLeft);
    else delta = r.right - (right - padRight);

    // The ends: it can go no further — so the first items stay at the
    // start and the last at the end, and only those between are centred.
    const max = Math.max(0, strip.scrollWidth - strip.clientWidth);
    const [min, top] = rtl ? [-max, 0] : [0, max];
    return Math.min(top, Math.max(min, Math.round(strip.scrollLeft + delta)));
}

function slide(strip: HTMLElement, item: Element, animate: boolean): void {
    const state = stripOf(strip);
    state.stop();
    const to = stripLeft(strip, item);
    if (to === null) return;
    const from = strip.scrollLeft;
    const duration = animate ? timeOf(strip, "--pg-anchor-strip-duration", DEFAULT_STRIP_DURATION) : 0;
    if (duration <= 0 || Math.abs(to - from) < 1) {
        strip.scrollTo({ left: to, behavior: "instant" });
        return;
    }
    const ease = easingOf(strip, "--pg-anchor-strip-easing");
    const start = performance.now();
    // The user's own wheel, touch or press on the row stops it.
    const stoppers = ["wheel", "touchstart", "pointerdown"] as const;
    const stop = (): void => {
        cancelAnimationFrame(state.frame);
        state.frame = 0;
        stoppers.forEach((type) => strip.removeEventListener(type, stop));
        state.stop = () => {};
    };
    const step = (now: number): void => {
        const t = Math.min(1, (now - start) / duration);
        strip.scrollTo({ left: from + (to - from) * ease(t), behavior: "instant" });
        if (t < 1) state.frame = requestAnimationFrame(step);
        else stop();
    };
    stoppers.forEach((type) => strip.addEventListener(type, stop, { passive: true }));
    state.stop = stop;
    state.frame = requestAnimationFrame(step);
}

/* Keep the marked item in view; the first time, at once. When the row
   changes width with the same item marked — a phone turned, a panel
   beside it opened — the item is put back in place at once too: the old
   scroll no longer shows it where it was, or at all. */
function follow(strip: HTMLElement): void {
    const state = stripOf(strip);
    const item = strip.querySelector(MARKED);
    const width = strip.clientWidth;
    const resized = width !== state.width;
    state.width = width;
    if (item === state.item) {
        if (item && resized) slide(strip, item, false);
        return;
    }
    const first = state.item === undefined;
    state.item = item;
    if (item) slide(strip, item, !first);
}

/* Only the newest call answers events — a late cleanup from an older one
   (React remounting) cannot switch it off. Same rule as the other packages. */
let live: object | null = null;

/* Start listening; returns the cleanup for a React effect. */
export function initAnchor(): () => void {
    if (typeof document === "undefined") return () => {};

    const self = {};
    live = self;

    let floats: HTMLElement[] = [];
    let areas: Element[] = [];
    let menus: HTMLElement[] = [];
    let rows: HTMLElement[] = [];
    let dirty = true;
    let frame = 0;
    const root = document.documentElement;
    let holding = root.getAttribute(EARLY) === "shown";

    const update = (): void => {
        frame = 0;
        if (live !== self) return;
        if (dirty) {
            dirty = false;
            floats = [...document.querySelectorAll<HTMLElement>(`[${VISIBLE}]`)];
            areas = [...document.querySelectorAll(`[${AVOID}]`)];
            menus = [...document.querySelectorAll<HTMLElement>(`[${SPY}]`)];
            rows = [...document.querySelectorAll<HTMLElement>(`[${STRIP}]`)];
            rowSizes?.disconnect();
            rows.forEach((row) => rowSizes?.observe(row));
            document.querySelectorAll(`[${ATTR}]`).forEach(reachable);
        }
        floats.forEach((el) => {
            show(el, holding);
            stepAside(el, areas);
        });
        menus.forEach(spy);
        // After the spy: a spy menu that is a strip follows its own mark.
        rows.forEach(follow);
    };
    const schedule = (): void => {
        if (!frame) frame = requestAnimationFrame(update);
    };
    // Loaded, and a task on: the scroll is back where it was, so the
    // floating elements are measured from now on, not held. A timer, not a
    // frame — a tab opened in the background draws no frames.
    const settle = (): void => {
        if (!holding || live !== self) return;
        holding = false;
        root.removeAttribute(EARLY);
        root.style.removeProperty(EARLY_PROGRESS);
        if (!root.getAttribute("style")) root.removeAttribute("style");
        schedule();
    };
    const onLoad = (): void => {
        schedule();
        setTimeout(settle);
    };

    // Leaving the page (a reload too): note for early.js whether the
    // floating elements are showing, and how far round the first ring is —
    // measured now, not read from what was last drawn, which may lag.
    const onPagehide = (): void => {
        if (live !== self) return;
        const all = [...document.querySelectorAll<HTMLElement>(`[${VISIBLE}]`)];
        if (!all.length) return;
        const ring = all.find((el) => el.hasAttribute(PROGRESS));
        const note = {
            shown: all.every((el) => measure(el).shown),
            progress: ring ? Number(measure(ring).done.toFixed(4)) : undefined,
        };
        try {
            const notes = JSON.parse(sessionStorage.getItem(EARLY_STORE) || "{}");
            const key = location.pathname + location.search;
            delete notes[key];
            notes[key] = note;
            // The newest 20 addresses are enough for Back and reloads.
            const keys = Object.keys(notes);
            keys.slice(0, Math.max(0, keys.length - 20)).forEach((k) => delete notes[k]);
            sessionStorage.setItem(EARLY_STORE, JSON.stringify(notes));
        } catch {
            // Storage full or blocked: the button comes a moment later, as before.
        }
    };

    // A strip's own width, not the window's: a row can narrow while the
    // window stays — a panel beside it opens.
    const rowSizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);

    const onClick = (event: MouseEvent): void => {
        if (live !== self || event.button !== 0 || !(event.target instanceof Element)) return;

        // In a strip with nothing marked, the item clicked comes into view.
        // A marked one is followed by update(), once the click has marked it.
        const row = event.target.closest<HTMLElement>(`[${STRIP}]`);
        const item = row && event.target.closest(ITEM);
        if (row && item && item !== row && row.contains(item)) {
            requestAnimationFrame(() => {
                if (live === self && !row.querySelector(MARKED)) slide(row, item, true);
            });
        }

        const el = event.target.closest(`[${ATTR}]`);
        if (!el) return;
        // A link opened in a new tab or window stays the browser's.
        if (isLink(el) && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
        const target = targetOf(el);
        if (target !== "top" && target !== "bottom" && !sectionOf(target)) return;
        event.preventDefault();
        // detail is 0 for a click that came from the keyboard.
        const byKeyboard = event.detail === 0;
        // What it asks for now, while it is there; the page a frame later:
        // a menu closed by this same click unlocks the page first, and the
        // section is measured where it has settled.
        const ask = askOf(el);
        requestAnimationFrame(() => go(ask, target, byKeyboard));
    };

    // Before any other click handler — targetFunctions closing the answer
    // above — so the place is noted while nothing has moved yet.
    const onClickFirst = (event: MouseEvent): void => {
        if (live !== self || !(event.target instanceof Element)) return;
        const box = event.target.closest(`[${STAY}]`);
        const item = box && event.target.closest(ITEM);
        // An item that scrolls the page itself is left to do that.
        if (!box || !item || !box.contains(item) || item.hasAttribute(ATTR)) return;
        if (keyword(item, "--pg-anchor-stay", ["auto", "none"] as const) === "none") return;
        stay(item);
    };

    const onKeydown = (event: KeyboardEvent): void => {
        if (live !== self || event.key !== "Enter" || !(event.target instanceof Element)) return;
        const el = event.target.closest(`[${ATTR}]`);
        if (!el || isNative(el) || el !== event.target) return;
        event.preventDefault();
        (el as HTMLElement).click();
    };

    // The marks a strip follows change often — the spy's, a tab's — and
    // need no new look round the page; anything else does.
    const MARKS = ["aria-current", "aria-selected", "aria-expanded"];
    const mo = new MutationObserver((records) => {
        if (records.some((r) => !r.attributeName || !MARKS.includes(r.attributeName))) dirty = true;
        schedule();
    });

    document.addEventListener("click", onClickFirst, true);
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKeydown);
    addEventListener("scroll", schedule, { passive: true });
    addEventListener("resize", schedule);
    addEventListener("load", onLoad);
    addEventListener("pagehide", onPagehide);
    mo.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: [ATTR, VISIBLE, PROGRESS, AVOID, SPY, STRIP, ...MARKS],
    });
    // Now, not a frame later: a strip shows its current item from the start.
    update();
    if (holding && document.readyState === "complete") setTimeout(settle);

    return () => {
        document.removeEventListener("click", onClickFirst, true);
        document.removeEventListener("click", onClick);
        stopStay();
        document.removeEventListener("keydown", onKeydown);
        removeEventListener("scroll", schedule);
        removeEventListener("resize", schedule);
        removeEventListener("load", onLoad);
        removeEventListener("pagehide", onPagehide);
        mo.disconnect();
        rowSizes?.disconnect();
        if (frame) cancelAnimationFrame(frame);
        if (live === self) live = null;
    };
}
