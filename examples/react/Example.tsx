"use client";

import { Fragment, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { initAnchor, setAnchorScroller } from "@plusguard/anchor";
import "@plusguard/anchor/index.css";
import { initTargetFunctions } from "@plusguard/target-functions";
import "@plusguard/target-functions/index.css";
import { ReactLenis, useLenis } from "lenis/react";
import "lenis/dist/lenis.css";

/*
 * Next (App Router). Mount once, high in the tree — the root layout:
 *
 *   <body>
 *       <Anchors />
 *       {children}
 *   </body>
 *
 * Anchors rendered later are handled too. In JSX a bare data-pg-anchor is
 * fine — React writes "true", which counts as empty. JSX writes only the
 * starting data-pg-anchor-visible="false"; from then on anchor owns it.
 *
 * early.js goes in the root layout's <head>, inline — on a reload halfway
 * down, the back-to-top button from the first frame. The README's React
 * section shows how.
 *
 * The tabs and the accordion are opened and closed by targetFunctions,
 * mounted beside it.
 */
export function Anchors() {
    useEffect(() => initAnchor(), []);
    return null;
}

export function TargetFunctions() {
    useEffect(() => initTargetFunctions(), []);
    return null;
}

/* Only on pages with Lenis, inside <ReactLenis root>: hands Lenis in, so a
   click glides with Lenis rather than beside it. */
export function LenisToAnchor() {
    const lenis = useLenis();
    useEffect(() => {
        if (!lenis) return;
        setAnchorScroller((top, ms, easing) =>
            lenis.scrollTo(top, ms ? { duration: ms / 1000, easing } : { immediate: true }),
        );
        return () => setAnchorScroller(null);
    }, [lenis]);
    return null;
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
export function Try({ lenis }: { lenis: boolean }) {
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
            <a href={lenis ? "?" : "?lenis"}>{lenis ? "Try without Lenis" : "Try with Lenis"}</a>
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
                <p>
                    Read on to the end of this tab, then press <strong>Notices</strong> — a short one — on the bar, which
                    has followed you down.
                </p>
                <p>
                    These paragraphs only make the tab long. A policy page reads like this: clause after clause, the
                    reader far below where the tab began by the time they reach the bottom.
                </p>
                <p>
                    The panels are all one height on a computer and on a phone alike: whatever is open sets the
                    page&apos;s length, so switching from a long tab to a short one takes the page out from under the
                    reader.
                </p>
                <p>
                    That is the moment this example is about. With nothing done, the reader is left where the long tab
                    ended — now the footer, or the next section — and the short tab they asked for is somewhere above.
                </p>
                <p>
                    With <code>--pg-anchor-when: passed</code>, anchor brings them back to the start of the new tab. Only
                    back up: at the top of the tabs, or above them, nothing moves.
                </p>
                <p>
                    It is the same on a computer as on a phone. Turn it off for one screen size with a media query —{" "}
                    <code>@media (width &gt;= 64rem) {"{"} .tabs {"{"} --pg-anchor-when: never {"}"} {"}"}</code> — no
                    pixels in the markup.
                </p>
                <p>A few more paragraphs, so the end of this tab is well below where it started, even on a tall screen.</p>
                <p>Clause seven. The reader is now a long way down the page.</p>
                <p>Clause eight. The bar above has stayed with them all the way — it is sticky, plain CSS.</p>
                <p>Clause nine. Nearly there.</p>
                <p>Clause ten, the last. Now press Notices.</p>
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
                <p>
                    A middling tab. Press another tab from up here, at its start: with <code>passed</code> the page does
                    not move; with <code>always</code> it does, down to the tab.
                </p>
                <p>
                    Its own address is <code>#t-procedures</code>: with &quot;writes #t-…&quot; on, the address ends in
                    it, and opening that address opens this tab — targetFunctions reads it.
                </p>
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
                <p>
                    One paragraph. Pressed from the bottom of Policies with <code>passed</code>, you are here, at its
                    start. With <code>never</code>, look where you were left.
                </p>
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
                <p>A short tab too.</p>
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
                <p>On a phone, a tab near the end of the bar: the bar slides to its end, and stops there.</p>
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
                <p>The last tab.</p>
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
                    <div key={id} className="tab-panel" id={id} data-pg-target={`${name} tab`} data-pg-target-active={i === 0 ? "true" : "false"}>
                        {body}
                    </div>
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
   order. ?lenis in the address runs it with Lenis — read once it is on
   screen, so the server and the first paint agree. */
export default function Example() {
    const [lenis, setLenis] = useState(false);
    const [ring, setRing] = useState<"on" | "off">("on");
    useEffect(() => setLenis(new URLSearchParams(location.search).has("lenis")), []);

    return (
        <>
            <Anchors />
            <TargetFunctions />
            {lenis && (
                <>
                    <ReactLenis root options={{ autoRaf: true }} />
                    <LenisToAnchor />
                </>
            )}

            <header>
                <strong>anchor</strong>
                <Spy className="menu" strip />
            </header>

            <main>
                <div className="intro">
                    <h1>anchor</h1>
                    <p>
                        A click glides the page to a section, the top or the bottom — the same glide with or without
                        Lenis. {lenis ? "This page runs Lenis now." : "This page runs without Lenis."}
                    </p>
                    <p>
                        The header&apos;s menu and the side list follow along: the link to the section you are in is
                        marked — and on a phone, where the header&apos;s menu scrolls sideways, it stays in view. The ↑
                        button shows after a screen of scrolling and slides out of the way of the grey bands in section
                        Two and of the footer. A ring round it fills as you go — from where it showed to the end of the
                        page: <code>data-pg-anchor-progress</code>.
                    </p>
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
                    <Try lenis={lenis} />
                </div>

                <aside className="side">
                    <Spy />
                </aside>

                <div>
                    <section id="one">
                        <h2>One</h2>
                        <p>
                            Reached from a <code>&lt;div&gt;</code>: <code>data-pg-anchor=&quot;#one&quot;</code> makes it
                            clickable, reachable with Tab and pressed with Enter. Every section lands below the fixed
                            header — <code>scroll-padding-top</code> on the page, plain CSS, a different height on phones.
                        </p>
                    </section>
                    <section id="two">
                        <h2>Two</h2>
                        <p>
                            Scroll slowly past the two grey bands below and watch the ↑ button. The first slides it up
                            out of the way, keeping <code>--pg-anchor-avoid-space</code>; the second lets it pass under,
                            going in at one edge and coming out at the other.
                        </p>
                        <p>
                            The &quot;3rem lower&quot; button lands here 3rem further down than the menu does:{" "}
                            <code>--pg-anchor-edge</code> on that button. A length, so it can change per screen size.
                        </p>
                        <Bands />
                    </section>
                    <section id="three">
                        <h2>Three</h2>
                        <p>
                            That link has <code>data-pg-anchor-hash=&quot;true&quot;</code>: the address now ends in{" "}
                            <code>#three</code>, and Back returns to where you were. Without it the address is left as
                            it is. &quot;Five&quot; has <code>&quot;replace&quot;</code>: the address ends in{" "}
                            <code>#five</code> too, but no step is added — Back leaves the page.
                        </p>
                    </section>
                    <section id="four">
                        <h2>Four</h2>
                        <p>
                            <code>--pg-anchor-duration: 400ms</code> on that button; the rest take the 1200ms default. A
                            CSS variable, so a phone can take its own, in a media query. Turn the wheel during a glide and
                            it stops — as with Lenis.
                        </p>
                    </section>
                    <section id="tabs">
                        <h2>Tabs</h2>
                        <p>
                            targetFunctions opens one tab at a time; anchor takes care of the scroll. Each tab is a link
                            to its panel. The bar is sticky and is a <code>data-pg-anchor-strip</code>: narrow the window
                            and the tab you press slides to the middle — the first ones stay at the start, the last at
                            the end.
                        </p>
                        <Tabs />
                    </section>
                    <section id="stay">
                        <h2>Stay</h2>
                        <p>
                            One answer at a time — targetFunctions: <code>close-faq-except-q2 toggle-q2</code>. Open the
                            long first answer, read down it, press the second question: the first closes above it.{" "}
                            <code>data-pg-anchor-stay</code> keeps the question you pressed where it is on the screen
                            meanwhile.
                        </p>
                        <Accordion />
                    </section>
                    <section id="five">
                        <h2>Five</h2>
                        <p>
                            Reached by &quot;Five · writes #five, no Back step&quot;? The address ends in{" "}
                            <code>#five</code> — <code>data-pg-anchor-hash=&quot;replace&quot;</code> wrote it in place of
                            the old one, so a reload lands here and Back leaves the page.
                        </p>
                        <p>
                            Scroll on to the footer: it is <code>data-pg-anchor-avoid</code> too, and the ↑ button steps
                            above it. A section too close to the end to climb to the line under the header is still
                            marked once the page has reached the bottom.
                        </p>
                    </section>
                </div>
            </main>

            <footer data-pg-anchor-avoid>A footer, avoided too.</footer>
            <BackToTop ring={ring === "on"} />
        </>
    );
}
