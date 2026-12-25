"use client";

import {
    createContext,
    Fragment,
    useContext,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    useSyncExternalStore,
    type CSSProperties,
    type ReactNode,
} from "react";
import { ReactLenis, useLenis } from "lenis/react";
import { initAnchor, setAnchorScroller } from "@plusguard/anchor";
import { initLoadingProgress, startLoading } from "@plusguard/loading-progress";
import { initScrollbar } from "@plusguard/scrollbar";
import { initTargetFunctions } from "@plusguard/target-functions";
import "lenis/dist/lenis.css";
import "@plusguard/anchor/index.css";
import "@plusguard/target-functions/index.css";
import "@plusguard/skeleton/index.css";
import "@plusguard/loading-progress/index.css";
import "@plusguard/scrollbar/index.css";
import "../example.css";
// Demo only: the box at the top left. On a site, leave both out.
import { DemoWait, readWait } from "./DemoWait";
import "../demo.css";

/*
 * anchor, in practice: the same page as examples/react, the way we would build
 * it on a site — with our other packages doing their part.
 *
 *   skeleton           the grey before the words: it holds their place, so a
 *                      link lands on its section before they have come
 *   loading-progress   the line along the top until all of it is there
 *   target-functions   opens the tabs and the answers
 *   scrollbar, Lenis   Plus Scroll: the page's scroll and its bar — what we
 *                      recommend; the page works the same without them
 *
 * On the skeleton every site of ours has: .pg-body > .pg-bodyUp +
 * .pg-bodyDown.
 *
 * Next (App Router). Mount once, high in the tree — the root layout:
 *
 *   <body>
 *       <LoadingLine />
 *       <PlusGuard />
 *       <SmoothScroll />
 *       <PageBar />
 *       <div className="pg-body">…</div>
 *   </body>
 *
 * In JSX a bare data-pg-anchor is fine — React writes "true", which counts as
 * empty. JSX writes only the starting data-pg-anchor-visible="false" and
 * data-pg-target-active; from then on the packages own them. early.js goes in
 * the root layout's <head>, inline: anchor's README shows how. On Next,
 * loading-progress wants to hear of a route change as well: doneLoading(), in
 * its README.
 */
export function PlusGuard() {
    useEffect(() => {
        const stops = [initLoadingProgress(), initTargetFunctions(), initAnchor(), initScrollbar()];
        return () => stops.reverse().forEach((stop) => stop());
    }, []);
    return null;
}

/* Written "loading": it runs from the first paint, and fills once the page has
   loaded and nothing on it is aria-busy any more. */
export function LoadingLine() {
    return <div data-pg-loading-progress="" data-pg-loading-progress-state="loading" suppressHydrationWarning />;
}

/* Plus Scroll, recommended: Lenis and our own bar. Either works without the
   other. autoToggle stops Lenis while something locks the page. */
export function SmoothScroll() {
    return (
        <ReactLenis root options={{ autoToggle: true }}>
            <LenisHands />
        </ReactLenis>
    );
}

/* Hands Lenis anchor's glides, so a click glides with Lenis rather than beside
   it. */
function LenisHands() {
    const lenis = useLenis();
    useEffect(() => {
        if (!lenis) return;
        setAnchorScroller((top, ms, easing) =>
            lenis.scrollTo(top, ms ? { duration: ms / 1000, easing } : { immediate: true }),
        );
        // The bar taken hold of: a glide still running stops there.
        const onPress = (e: PointerEvent) => {
            if ((e.target as Element).closest('[data-pg-scrollbar=""]')) lenis.scrollTo(lenis.scroll, { immediate: true });
        };
        addEventListener("pointerdown", onPress, true);
        return () => {
            removeEventListener("pointerdown", onPress, true);
            setAnchorScroller(null);
        };
    }, [lenis]);
    return null;
}

/* Left out, the browser's own bar shows. */
export function PageBar() {
    return (
        <div data-pg-scrollbar="">
            <div data-pg-scrollbar-grip="">
                <div data-pg-scrollbar-thumb="" />
            </div>
        </div>
    );
}

/* The server, played by a timer: on a site, a fetch. It takes as long as the box
   at the top left says. */
const server = () => new Promise<void>((done) => setTimeout(done, readWait()));

/* Is what was asked for here yet? null asks for nothing. Asked for something else
   before it came, only the last counts. The line at the top runs meanwhile. */
function useServer(asked: string | null): boolean {
    const [came, setCame] = useState<string | null>(null);
    useEffect(() => {
        if (asked === null) return;
        let gone = false;
        const done = startLoading();
        server().then(() => {
            done();
            if (!gone) setCame(asked);
        });
        return () => {
            gone = true;
            done();
        };
    }, [asked]);
    return asked !== null && came === asked;
}

/* Words that come from the server. Until then skeleton's grey, a <p> each, as
   many lines as the words take: on a phone, from 48rem, from 64rem. The section
   keeps its height, so a link lands on it before they are here. In a tab they
   are asked for the first time it opens. */
const Opened = createContext(true);

export function Words({ lines, children }: { lines: number[][]; children: ReactNode }) {
    const opened = useContext(Opened);
    const ready = useServer(opened ? "words" : null);
    return (
        <div aria-busy={opened && !ready}>
            {ready
                ? children
                : lines.map(([s, m, l], i) => (
                      <p
                          key={i}
                          className="wait"
                          data-pg-skeleton="text"
                          style={{ "--s": s, "--m": m, "--l": l } as CSSProperties}
                          aria-hidden="true"
                      />
                  ))}
        </div>
    );
}

/* A row of switches: one is pressed, and pressing another says so. */
function Choice<T extends string>({
    label,
    options,
    value,
    onChange,
}: {
    label: string;
    options: [T, string][];
    value: T;
    onChange: (v: T) => void;
}) {
    return (
        <div>
            <span>{label}</span>
            {options.map(([v, text]) => (
                <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>
                    {text}
                </button>
            ))}
        </div>
    );
}

/*
 * 1 · The header's menu and the side list: a spy each — the link to the
 * section you are in is marked (data-pg-anchor-current) and a marker slides
 * under it, through --pg-anchor-current-left and -width. The header's menu
 * is a strip too: on a phone it scrolls sideways and keeps the current link
 * in view. The sections clear the fixed header with scroll-padding-top on
 * the page — plain CSS, a different height on phones.
 */
export const SECTIONS = [
    { id: "one", label: "One" },
    { id: "two", label: "Two" },
    { id: "three", label: "Three" },
    { id: "four", label: "Four" },
    { id: "tabs", label: "Tabs" },
    { id: "stay", label: "Stay" },
    { id: "five", label: "Five" },
];

export function Spy({ className, strip }: { className?: string; strip?: boolean }) {
    return (
        <nav className={className} data-pg-anchor-spy data-pg-anchor-strip={strip ? "" : undefined}>
            {SECTIONS.map(({ id, label }) => (
                <a key={id} href={`#${id}`} data-pg-anchor>
                    {label}
                </a>
            ))}
            <span className="marker" aria-hidden="true" />
        </nav>
    );
}

/* 2 · What a click can be: a <div> (data-pg-anchor="#one" makes it
   clickable, reachable with Tab, pressed with Enter), a link that writes
   the address — with a Back step, or in place — and buttons with their own
   duration or edge, or one to the bottom. Both are CSS variables, so a
   phone can take its own. */
export function Try() {
    return (
        <div className="try">
            <div data-pg-anchor="#one">↓ A &lt;div&gt;, not a link</div>
            <a href="#three" data-pg-anchor data-pg-anchor-hash="true">
                Three · writes #three
            </a>
            <a href="#five" data-pg-anchor data-pg-anchor-hash="replace">
                Five · writes #five, no Back step
            </a>
            <button type="button" data-pg-anchor="#four" style={{ "--pg-anchor-duration": "400ms" } as CSSProperties}>
                Four · 400ms
            </button>
            <button type="button" data-pg-anchor="#two" style={{ "--pg-anchor-edge": "3rem" } as CSSProperties}>
                Two · 3rem lower
            </button>
            <button type="button" data-pg-anchor="bottom">
                Bottom
            </button>
        </div>
    );
}

/* 3 · Areas the ↑ button keeps clear of: data-pg-anchor-avoid — it slides
   up out of the way, keeping --pg-anchor-avoid-space (best at the end, like
   the footer); ="hide" — it stays put and passes under (best mid-page). */
export function Bands() {
    return (
        <>
            <div className="band" data-pg-anchor-avoid>
                <p>
                    <code>data-pg-anchor-avoid</code> — the ↑ button slides above this band.
                </p>
            </div>
            <div className="band" data-pg-anchor-avoid="hide">
                <p>
                    <code>data-pg-anchor-avoid=&quot;hide&quot;</code> — the ↑ button passes under this band.
                </p>
            </div>
        </>
    );
}

/*
 * 4 · Tabs: targetFunctions opens one at a time, anchor scrolls. Each tab
 * is a link to its panel; the bar is sticky and a strip.
 *
 * - --pg-anchor-when: passed — from far down a long tab, a short one brings
 *   the reader back to its start; from its start, or above, nothing moves.
 *   "always" scrolls every time, "never" not at all. Per screen size, in a
 *   media query: @media (width >= 64rem) { .tabs { --pg-anchor-when: never } }
 * - data-pg-anchor-hash="true" writes #t-notices to the address, a Back
 *   step each time; opening that address opens the tab — targetFunctions
 *   reads it. "replace" writes it in place: Back leaves the page.
 * - --pg-anchor-strip: center | start | none — where the strip puts the tab
 *   pressed; --pg-anchor-strip-duration, how fast it slides (0s: at once).
 *
 * The switches here set each on the box or the bar — what a stylesheet
 * would set.
 */
export type TabItem = { id: string; name: string; title: string; body: ReactNode };

export const TABS: TabItem[] = [
    {
        id: "t-policies",
        name: "t1",
        title: "Policies",
        body: (
            <>
                <h3>Policies — a long tab</h3>
                <Words lines={[[3, 2, 2], [4, 3, 2], [5, 3, 3], [5, 3, 3], [4, 3, 2], [5, 3, 3], [2, 2, 2], [2, 1, 1], [2, 2, 1], [1, 1, 1], [1, 1, 1]]}>
                    <p>
                        Read on to the end of this tab, then press <strong>Notices</strong> — a short one — on
                        the bar, which has followed you down.
                    </p>
                    <p>
                        These paragraphs only make the tab long. A policy page reads like this: clause after
                        clause, the reader far below where the tab began by the time they reach the bottom.
                    </p>
                    <p>
                        The panels are all one height on a computer and on a phone alike: whatever is open sets
                        the page&apos;s length, so switching from a long tab to a short one takes the page out
                        from under the reader.
                    </p>
                    <p>
                        That is the moment this example is about. With nothing done, the reader is left where
                        the long tab ended — now the footer, or the next section — and the short tab they asked
                        for is somewhere above.
                    </p>
                    <p>
                        With <code>--pg-anchor-when: passed</code>, anchor brings them back to the start of the
                        new tab. Only back up: at the top of the tabs, or above them, nothing moves.
                    </p>
                    <p>
                        It is the same on a computer as on a phone. Turn it off for one screen size with a media
                        query — <code>@media (width &gt;= 64rem) {"{"} .tabs {"{"} --pg-anchor-when: never {"}"}{" "}
                        {"}"}</code> — no pixels in the markup.
                    </p>
                    <p>
                        A few more paragraphs, so the end of this tab is well below where it started, even on a
                        tall screen.
                    </p>
                    <p>Clause seven. The reader is now a long way down the page.</p>
                    <p>Clause eight. The bar above has stayed with them all the way — it is sticky, plain CSS.</p>
                    <p>Clause nine. Nearly there.</p>
                    <p>Clause ten, the last. Now press Notices.</p>
                </Words>
            </>
        ),
    },
    {
        id: "t-procedures",
        name: "t2",
        title: "Procedures",
        body: (
            <>
                <h3>Procedures</h3>
                <Words lines={[[3, 2, 2], [4, 2, 2]]}>
                    <p>
                        A middling tab. Press another tab from up here, at its start: with <code>passed</code>{" "}
                        the page does not move; with <code>always</code> it does, down to the tab.
                    </p>
                    <p>
                        Its own address is <code>#t-procedures</code>: with &quot;writes #t-…&quot; on, the
                        address ends in it, and opening that address opens this tab — targetFunctions reads it.
                    </p>
                </Words>
            </>
        ),
    },
    {
        id: "t-notices",
        name: "t3",
        title: "Notices",
        body: (
            <>
                <h3>Notices — a short tab</h3>
                <Words lines={[[3, 2, 2]]}>
                    <p>
                        One paragraph. Pressed from the bottom of Policies with <code>passed</code>, you are
                        here, at its start. With <code>never</code>, look where you were left.
                    </p>
                </Words>
            </>
        ),
    },
    {
        id: "t-cookies",
        name: "t4",
        title: "Cookie policy",
        body: (
            <>
                <h3>Cookie policy</h3>
                <Words lines={[[1, 1, 1]]}>
                    <p>A short tab too.</p>
                </Words>
            </>
        ),
    },
    {
        id: "t-request",
        name: "t5",
        title: "Request form",
        body: (
            <>
                <h3>Request form</h3>
                <Words lines={[[2, 2, 1]]}>
                    <p>On a phone, a tab near the end of the bar: the bar slides to its end, and stops there.</p>
                </Words>
            </>
        ),
    },
    {
        id: "t-archive",
        name: "t6",
        title: "Archive",
        body: (
            <>
                <h3>Archive</h3>
                <Words lines={[[1, 1, 1]]}>
                    <p>The last tab.</p>
                </Words>
            </>
        ),
    },
];

type When = "passed" | "always" | "never";
type Hash = "false" | "true" | "replace";
type Strip = "center" | "start" | "none";
type Speed = "500ms" | "1.2s" | "0s";

const WORDS: Record<When, ReactNode> = {
    passed: (
        <>
            <code>passed</code>: from the bottom of a long tab, a short one brings you back to its start. From its
            start, or above, nothing moves.
        </>
    ),
    always: (
        <>
            <code>always</code>: every tab scrolls to its start — from above too, so the page moves down when you press
            a tab at the top.
        </>
    ),
    never: (
        <>
            <code>never</code>: no scroll. Read to the end of Policies and press Notices — you are left where Policies
            ended.
        </>
    ),
};

/* A tab's panel. Its words come the first time it opens — as a product's
   reviews or its delivery would: the open one with the page, the others when
   pressed. Watching its state covers a press, a link and the address. */
function Panel({ id, name, first, children }: { id: string; name: string; first: boolean; children: ReactNode }) {
    const ref = useRef<HTMLDivElement>(null);
    const [opened, setOpened] = useState(false);
    useEffect(() => {
        const panel = ref.current!;
        const look = () => {
            if (panel.dataset.pgTargetActive === "true") setOpened(true);
        };
        look();
        const watch = new MutationObserver(look);
        watch.observe(panel, { attributeFilter: ["data-pg-target-active"] });
        return () => watch.disconnect();
    }, []);
    return (
        <div ref={ref} className="tab-panel" id={id} data-pg-target={`${name} tab`} data-pg-target-active={first ? "true" : "false"}>
            <Opened.Provider value={opened}>{children}</Opened.Provider>
        </div>
    );
}

export function Tabs({ tabs = TABS }: { tabs?: TabItem[] }) {
    const [when, setWhen] = useState<When>("passed");
    const [hash, setHash] = useState<Hash>("false");
    const [strip, setStrip] = useState<Strip>("center");
    const [speed, setSpeed] = useState<Speed>("500ms");
    return (
        <>
            <div className="controls">
                <Choice
                    label="When a tab scrolls"
                    options={[
                        ["passed", "passed"],
                        ["always", "always"],
                        ["never", "never"],
                    ]}
                    value={when}
                    onChange={setWhen}
                />
                <Choice
                    label="The address bar"
                    options={[
                        ["false", "left as it is"],
                        ["true", "writes #t-… · Back by tab"],
                        ["replace", "writes #t-… · Back leaves"],
                    ]}
                    value={hash}
                    onChange={setHash}
                />
                <Choice
                    label="The bar puts the tab"
                    options={[
                        ["center", "center"],
                        ["start", "start"],
                        ["none", "none"],
                    ]}
                    value={strip}
                    onChange={setStrip}
                />
                <Choice
                    label="The bar slides"
                    options={[
                        ["500ms", "500ms"],
                        ["1.2s", "1.2s"],
                        ["0s", "at once"],
                    ]}
                    value={speed}
                    onChange={setSpeed}
                />
            </div>
            <p>{WORDS[when]}</p>

            <div className="tabs" data-pg-anchor-hash={hash} style={{ "--pg-anchor-when": when } as CSSProperties}>
                <nav
                    className="tab-list"
                    data-pg-anchor-strip
                    style={{ "--pg-anchor-strip": strip, "--pg-anchor-strip-duration": speed } as CSSProperties}
                >
                    {tabs.map(({ id, name, title }) => (
                        <a
                            key={id}
                            className="tab"
                            href={`#${id}`}
                            data-pg-anchor
                            data-pg-target-functions={`close-tab-except-${name} open-${name}`}
                            aria-controls={id}
                        >
                            {title}
                        </a>
                    ))}
                </nav>
                {tabs.map(({ id, name, body }, i) => (
                    <Panel key={id} id={id} name={name} first={i === 0}>
                        {body}
                    </Panel>
                ))}
            </div>
        </>
    );
}

/*
 * 5 · Stay: one answer at a time (targetFunctions). When the answer above
 * closes, the question pressed would ride up with it — off the top of a
 * phone's screen, if that answer was long. data-pg-anchor-stay on the box
 * keeps it where it is, frame by frame, for as long as the page above it
 * moves. --pg-anchor-stay: none, in a breakpoint, turns it off there.
 *
 *   .acc-body { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 0.5s ease; }
 *   .acc-body > div { overflow: hidden; }
 *   .acc-body[data-pg-target-active="true"] { grid-template-rows: 1fr; }
 */
export type Question = { id: string; q: string; a: ReactNode };

export const QUESTIONS: Question[] = [
    {
        id: "q1",
        q: "1. A long answer",
        a: (
            <>
                <p>A long answer. Read down it, then press the question below it — a short one.</p>
                <p>
                    This answer closes over half a second as the next one opens. Everything below it rides up by its
                    height: the question you pressed too.
                </p>
                <p>
                    On a phone, with a long answer, that is far enough to take the question off the top of the screen:
                    the reader is left looking at whatever came after.
                </p>
                <p>
                    With <code>data-pg-anchor-stay</code> on the accordion, the page scrolls by exactly what the question
                    would have moved, frame by frame, for as long as it moves. The question stays put; the answer above
                    slides away out of the top of the screen.
                </p>
                <p>It measures every frame rather than knowing the animation, so any length or curve works — or none at all.</p>
                <p>A few more lines, so this answer is taller than a phone&apos;s screen.</p>
                <p>Nearly there.</p>
                <p>The end of the long answer. Now press the next question.</p>
            </>
        ),
    },
    { id: "q2", q: "2. A short one", a: <p>Short. Pressed from the end of the first, it stayed where you pressed it.</p> },
    {
        id: "q3",
        q: "3. Another short one",
        a: <p>Press the first again from here: it opens above, and nothing below it moves on screen but what it pushes down.</p>,
    },
];

export function Accordion({ questions = QUESTIONS }: { questions?: Question[] }) {
    const [stay, setStay] = useState<"auto" | "none">("auto");
    return (
        <>
            <div className="controls">
                <Choice
                    label="The question pressed"
                    options={[
                        ["auto", "stays"],
                        ["none", "rides up"],
                    ]}
                    value={stay}
                    onChange={setStay}
                />
            </div>
            <div className="acc" data-pg-anchor-stay style={{ "--pg-anchor-stay": stay } as CSSProperties}>
                {questions.map(({ id, q, a }) => (
                    <Fragment key={id}>
                        <button
                            type="button"
                            className="acc-head"
                            data-pg-target-functions={`close-faq-except-${id} toggle-${id}`}
                            aria-controls={id}
                        >
                            {q}
                        </button>
                        <div className="acc-body" id={id} data-pg-target={`${id} faq`} data-pg-target-active="false">
                            <div>{a}</div>
                        </div>
                    </Fragment>
                ))}
            </div>
        </>
    );
}

/*
 * 6 · Back to top: shows after a screen of scrolling (--pg-anchor-show-after,
 * per screen size in CSS), keeps --pg-anchor-avoid-space from avoided areas
 * — --pg-anchor-avoid: none ignores them. data-pg-anchor-progress: a ring
 * round it, filling from where it showed to the end of the page. Its hover
 * look goes inside @media (hover: hover).
 */
export function BackToTop({ ring = true }: { ring?: boolean }) {
    return (
        <button
            type="button"
            className="up"
            data-pg-anchor="top"
            data-pg-anchor-visible="false"
            data-pg-anchor-progress={ring ? "" : undefined}
            aria-label="Back to top"
        >
            ↑
        </button>
    );
}

/* The example page, as the static one: the same sections, in the same
   order. */
export default function InPractice() {
    // A site has both on: the switches are the example's.
    const [lenis, setLenis] = useState(true);
    const [bar, setBar] = useState(true);
    const [ring, setRing] = useState<"on" | "off">("on");
    return (
        <>
            {/* Demo only: how long the made-up server takes. */}
            <DemoWait />
            <LoadingLine />
            <PlusGuard />
            {lenis && <SmoothScroll />}
            {bar && <PageBar />}
            {/* The skeleton. What is fixed over the page stands outside it. */}
            <div className="pg-body">
                <div className="pg-bodyUp">
                    <header>
                        <strong>anchor</strong>
                        <Spy className="menu" strip />
                    </header>

                    <main>
                        <div className="intro">
                            <h1>anchor</h1>
                            <p>
                                A click glides the page to a section, the top or the bottom — the same glide with or without
                                Lenis.
                            </p>
                            <p>
                                The header&apos;s menu and the side list follow along: the link to the section you are in is
                                marked — and on a phone, where the header&apos;s menu scrolls sideways, it stays in view. The ↑
                                button shows after a screen of scrolling and slides out of the way of the grey bands in section
                                Two and of the footer. A ring round it fills as you go — from where it showed to the end of the
                                page: <code>data-pg-anchor-progress</code>.
                            </p>
                            <p>
                                The same page as the example, with our other packages at work: skeleton, loading-progress,
                                target-functions and scrollbar. The words come from a made-up server; the headings are here from
                                the start, and the grey holds the words&apos; place — so a link lands where it should before they
                                have come. A tab&apos;s words are asked for the first time you press it.
                            </p>
                            <div className="switches">
                                <SchemeSwitch />
                                <Switch label="Smooth scroll" on="Lenis" off="Without" value={lenis} set={setLenis} />
                                <Switch label="Scrollbar" on="Our scrollbar" off="Browser's" value={bar} set={setBar} />
                            </div>
                            <div className="controls">
                                <Choice
                                    label="The ↑ button's ring"
                                    options={[
                                        ["on", "on"],
                                        ["off", "off"],
                                    ]}
                                    value={ring}
                                    onChange={setRing}
                                />
                            </div>
                            <Try />
                        </div>

                        <aside className="side">
                            <Spy />
                        </aside>

                        <div>
                            <section id="one">
                                <h2>One</h2>
                                <Words lines={[[6, 4, 3]]}>
                                    <p>
                                        Reached from a <code>&lt;div&gt;</code>:{" "}
                                        <code>data-pg-anchor=&quot;#one&quot;</code> makes it clickable, reachable with
                                        Tab and pressed with Enter. Every section lands below the fixed header —{" "}
                                        <code>scroll-padding-top</code> on the page, plain CSS, a different height on
                                        phones.
                                    </p>
                                </Words>
                            </section>
                            <section id="two">
                                <h2>Two</h2>
                                <Words lines={[[9, 6, 5], [4, 3, 2]]}>
                                    <p>
                                        Scroll slowly past the two grey bands below and watch the ↑ button. The first,{" "}
                                        <code>data-pg-anchor-avoid</code>: the button slides up out of its way, keeping{" "}
                                        <code>--pg-anchor-avoid-space</code>, and drops back once it has gone by — best
                                        for areas at the end, like the footer. The second,{" "}
                                        <code>data-pg-anchor-avoid=&quot;hide&quot;</code>: the button stays put and
                                        passes under it, going in at one edge and coming out at the other — best
                                        mid-page.
                                    </p>
                                    <p>
                                        The &quot;3rem lower&quot; button lands here 3rem further down than the menu
                                        does: <code>--pg-anchor-edge</code> on that button. A length, so it can change
                                        per screen size.
                                    </p>
                                </Words>
                                <Bands />
                            </section>
                            <section id="three">
                                <h2>Three</h2>
                                <Words lines={[[6, 4, 4]]}>
                                    <p>
                                        That link has <code>data-pg-anchor-hash=&quot;true&quot;</code>: the address now
                                        ends in <code>#three</code>, and Back returns to where you were. Without it the
                                        address is left as it is. &quot;Five&quot; has <code>&quot;replace&quot;</code>:
                                        the address ends in <code>#five</code> too, but no step is added — Back leaves
                                        the page.
                                    </p>
                                </Words>
                            </section>
                            <section id="four">
                                <h2>Four</h2>
                                <Words lines={[[5, 3, 3]]}>
                                    <p>
                                        <code>--pg-anchor-duration: 400ms</code> on that button; the rest take the
                                        1200ms default. A CSS variable, so a phone can take its own, in a media query.
                                        Turn the wheel during a glide and it stops — as with Lenis.
                                    </p>
                                </Words>
                            </section>
                            <section id="tabs">
                                <h2>Tabs</h2>
                                <Words lines={[[8, 5, 5]]}>
                                    <p>
                                        targetFunctions opens one tab at a time; anchor takes care of the scroll. Each
                                        tab is a link to its panel: <code>&lt;a href=&quot;#t-notices&quot;
                                        data-pg-anchor data-pg-target-functions=&quot;close-tab-except-t3
                                        open-t3&quot;&gt;</code>. The bar is sticky and is a{" "}
                                        <code>data-pg-anchor-strip</code>: narrow the window and the tab you press
                                        slides to the middle — the first ones stay at the start, the last at the end.
                                    </p>
                                </Words>
                                <Tabs />
                            </section>
                            <section id="stay">
                                <h2>Stay</h2>
                                <Words lines={[[7, 5, 4]]}>
                                    <p>
                                        One answer at a time — targetFunctions: <code>close-faq-except-q2
                                        toggle-q2</code>. Open the long first answer, read down it, press the second
                                        question: the first closes above it. <code>data-pg-anchor-stay</code> on the
                                        accordion keeps the question you pressed where it is on the screen meanwhile. An
                                        answer closing below it moves nothing anyway.
                                    </p>
                                </Words>
                                <Accordion />
                            </section>
                            <section id="five">
                                <h2>Five</h2>
                                <Words lines={[[4, 3, 3], [5, 3, 3]]}>
                                    <p>
                                        Reached by &quot;Five · writes #five, no Back step&quot;? The address ends in{" "}
                                        <code>#five</code> — <code>data-pg-anchor-hash=&quot;replace&quot;</code> wrote
                                        it in place of the old one, so a reload lands here and Back leaves the page.
                                    </p>
                                    <p>
                                        Scroll on to the footer: it is <code>data-pg-anchor-avoid</code> too, and the ↑
                                        button steps above it. A section too close to the end to climb to the line under
                                        the header is still marked once the page has reached the bottom.
                                    </p>
                                </Words>
                            </section>
                        </div>
                    </main>
                </div>
                <div className="pg-bodyDown">
                    <footer data-pg-anchor-avoid>A footer, avoided too.</footer>
                </div>
            </div>
            <BackToTop ring={ring === "on"} />
        </>
    );
}

/* ---------- The example's own: its switches ---------- */

type SwitchProps = { label: string; on: string; off: string; value: boolean; set: (value: boolean) => void };

function Switch({ label, on, off, value, set }: SwitchProps) {
    return (
        <div className="scheme" role="group" aria-label={label}>
            <button type="button" aria-pressed={value} onClick={() => set(true)}>
                {on}
            </button>
            <button type="button" aria-pressed={!value} onClick={() => set(false)}>
                {off}
            </button>
        </div>
    );
}

/* ---------- The example's own: the colour scheme, one for every example ---- */

function useScheme() {
    const value = useSyncExternalStore(
        listen,
        () => localStorage.getItem("pg-example-scheme") || "system",
        () => "system",
    );
    const set = (next: string) => {
        localStorage.setItem("pg-example-scheme", next);
        dispatchEvent(new Event("pg-example:kept"));
    };
    return [value, set] as const;
}
function listen(changed: () => void) {
    addEventListener("storage", changed);
    addEventListener("pg-example:kept", changed);
    return () => {
        removeEventListener("storage", changed);
        removeEventListener("pg-example:kept", changed);
    };
}

function SchemeSwitch() {
    const [choice, setChoice] = useScheme();
    // Before the paint, not after it: no flash of the other one.
    useLayoutEffect(() => {
        const system = matchMedia("(prefers-color-scheme: dark)");
        const apply = () => {
            const dark = choice === "dark" || (choice === "system" && system.matches);
            document.documentElement.dataset.scheme = dark ? "dark" : "light";
        };
        apply();
        system.addEventListener("change", apply);
        return () => system.removeEventListener("change", apply);
    }, [choice]);
    return (
        <div className="scheme" role="group" aria-label="Colour scheme">
            {["system", "light", "dark"].map((c) => (
                <button key={c} type="button" aria-pressed={c === choice} onClick={() => setChoice(c)}>
                    {c[0].toUpperCase() + c.slice(1)}
                </button>
            ))}
        </div>
    );
}
