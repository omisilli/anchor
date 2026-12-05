/*
 * anchor — early.js: on a reload, the back-to-top button where it was.
 *
 * A data-pg-anchor-visible element shows once initAnchor() has measured
 * the scroll — a moment after the page is drawn. On a reload halfway down,
 * the browser puts the page back where it was at once, but the button
 * comes a moment later. initAnchor() notes, as the page is left, whether
 * its floating elements were showing; this little script reads that before
 * anything is drawn and marks <html> with data-pg-anchor-early="shown" —
 * index.css shows them from the first frame, and initAnchor() takes over
 * once the page has loaded.
 *
 * Only on a reload or Back/Forward to the same address, where the browser
 * restores the scroll; a fresh visit starts at the top, as the button does.
 *
 * A classic script in <head> — not deferred, not a module: this file from
 * the CDN as its src, or its text written inline there (README). No
 * dependencies; nothing to call. Nothing here may spell the tag that ends
 * a script, so that the text can be inlined as it is.
 */
(function () {
    var nav = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
    var type = nav ? nav.type : "";
    if (type !== "reload" && type !== "back_forward") return;
    if (history.scrollRestoration === "manual") return;
    var saved;
    try {
        saved = JSON.parse(sessionStorage.getItem("pg-anchor-early") || "{}")[location.pathname + location.search];
    } catch (e) {
        return;
    }
    if (!saved || saved.shown !== true) return;
    var root = document.documentElement;
    root.setAttribute("data-pg-anchor-early", "shown");
    // The ring, as far round as it was.
    if (typeof saved.progress === "number") root.style.setProperty("--pg-anchor-early-progress", String(saved.progress));
})();
