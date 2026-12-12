/* Shared behaviour for all three pages:
   navigation, page-transition fallback, scroll reveals,
   project dialogs, icon fallbacks and small micro-interactions. */
(function () {
    'use strict';

    var root = document.documentElement;
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    var supportsVT = root.classList.contains('has-vt');

    /* ---------- Navigation ---------- */
    var nav = document.querySelector('[data-nav]');
    if (nav) {
        var toggle = nav.querySelector('.menu-toggle');
        var menu = nav.querySelector('#site-menu');
        var backdrop = nav.querySelector('.menu-backdrop');
        var mobile = window.matchMedia('(max-width: 820px)');

        var setMenu = function (open) {
            nav.classList.toggle('is-open', open);
            toggle.setAttribute('aria-expanded', String(open));
            toggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
            menu.inert = mobile.matches && !open;
        };
        var syncMenu = function () { setMenu(false); };

        toggle.addEventListener('click', function () {
            var open = toggle.getAttribute('aria-expanded') !== 'true';
            setMenu(open);
            if (open) {
                var first = menu.querySelector('a');
                if (first) first.focus({ preventScroll: true });
            }
        });
        backdrop.addEventListener('click', function () { setMenu(false); toggle.focus(); });
        menu.addEventListener('click', function (event) {
            if (event.target.closest('a')) setMenu(false);
        });
        menu.addEventListener('focusout', function (event) {
            if (!mobile.matches) return;
            var next = event.relatedTarget;
            if (next && next !== toggle && !menu.contains(next)) setMenu(false);
        });
        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && nav.classList.contains('is-open')) {
                setMenu(false);
                toggle.focus();
            }
        });
        if (mobile.addEventListener) mobile.addEventListener('change', syncMenu);
        else mobile.addListener(syncMenu);
        syncMenu();

        // Deepen the glass once the page scrolls.
        var onScroll = function () { nav.classList.toggle('is-scrolled', window.scrollY > 12); };
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
    }

    /* ---------- Page transition fallback ----------
       Browsers with cross-document View Transitions animate natively (style.css).
       Elsewhere: fade the page into the destination theme colour, then navigate. */
    var THEME_BG = { home: '#0B1120', projects: '#09090B', skills: '#0D0D0D' };
    var veil = document.querySelector('.page-veil');

    if (root.classList.contains('is-entering')) {
        setTimeout(function () { root.classList.remove('is-entering'); }, 700);
    }

    if (!supportsVT && veil) {
        document.addEventListener('click', function (event) {
            if (event.defaultPrevented || event.button !== 0) return;
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            if (reduceMotion.matches) return;

            var link = event.target.closest('a[href]');
            if (!link || link.target === '_blank' || link.hasAttribute('download')) return;

            var url = new URL(link.href, location.href);
            if (url.origin !== location.origin) return;
            // Same page (hash links) scrolls instead of navigating.
            if (url.pathname === location.pathname && url.search === location.search) return;

            var page = window.__pageOf ? window.__pageOf(url.href) : null;
            if (!page) return;

            event.preventDefault();
            veil.style.background = THEME_BG[page];
            root.classList.add('is-leaving');
            setTimeout(function () { location.href = url.href; }, 360);
        });

        // Coming back through the back/forward cache: undo the exit state.
        window.addEventListener('pageshow', function (event) {
            if (event.persisted) root.classList.remove('is-leaving');
        });
    }

    /* ---------- Scroll reveal ---------- */
    // Give each child of a [data-stagger] group its index for staggered delays.
    document.querySelectorAll('[data-stagger]').forEach(function (group) {
        group.querySelectorAll(':scope > [data-reveal]').forEach(function (el, i) {
            el.style.setProperty('--i', i);
        });
    });

    var revealItems = document.querySelectorAll('[data-reveal]');
    var finishReveal = function (el) {
        // Once shown, hand transitions back to the element's own hover styles.
        var delay = parseFloat(getComputedStyle(el).transitionDelay) || 0;
        setTimeout(function () {
            el.removeAttribute('data-reveal');
            el.classList.remove('is-visible');
            el.style.removeProperty('--i');
        }, 700 + delay * 1000);
    };

    if ('IntersectionObserver' in window && !reduceMotion.matches) {
        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                entry.target.classList.add('is-visible');
                observer.unobserve(entry.target);
                finishReveal(entry.target);
            });
        }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
        revealItems.forEach(function (el) { observer.observe(el); });
    } else {
        revealItems.forEach(function (el) { el.removeAttribute('data-reveal'); });
    }

    /* ---------- Pause off-screen decoration ----------
       Looping background animations stop while their section can't be seen,
       so the browser only animates what is on screen. */
    var motionZones = document.querySelectorAll('.hero, .projects-hero, .skills-hero, .building');
    if ('IntersectionObserver' in window && motionZones.length) {
        var zoneObserver = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                entry.target.classList.toggle('is-paused', !entry.isIntersecting);
            });
        }, { rootMargin: '100px 0px' });
        motionZones.forEach(function (zone) { zoneObserver.observe(zone); });
    }

    /* ---------- Project detail dialogs ---------- */
    var closeDialog = function (dialog) {
        if (!dialog.open || dialog.classList.contains('is-closing')) return;
        if (reduceMotion.matches) { dialog.close(); return; }
        dialog.classList.add('is-closing');
        setTimeout(function () {
            dialog.classList.remove('is-closing');
            dialog.close();
        }, 220);
    };

    document.querySelectorAll('[data-open-dialog]').forEach(function (button) {
        var dialog = document.getElementById(button.dataset.openDialog);
        if (!dialog || typeof dialog.showModal !== 'function') return;
        button.addEventListener('click', function () {
            dialog._opener = button;
            dialog.showModal();
            var body = dialog.querySelector('.dialog-body');
            if (body) body.scrollTop = 0;
            // "Demo Video" buttons move focus straight to the video player.
            var target = button.dataset.dialogFocus && dialog.querySelector(button.dataset.dialogFocus);
            if (target) target.focus({ preventScroll: true });
        });
    });

    document.querySelectorAll('.project-dialog').forEach(function (dialog) {
        dialog.addEventListener('click', function (event) {
            // Close on the close button, or on a click on the backdrop.
            if (event.target.closest('[data-close-dialog]') || event.target === dialog) closeDialog(dialog);
        });
        dialog.addEventListener('cancel', function (event) {
            event.preventDefault();
            closeDialog(dialog);
        });
        dialog.addEventListener('close', function () {
            if (dialog._opener) dialog._opener.focus();
        });

        // Demo video: load on first open, autoplay muted while open, pause and rewind on close.
        var video = dialog.querySelector('video[data-src]');
        if (!video) return;
        new MutationObserver(function () {
            if (!dialog.open) {
                video.pause();
                video.currentTime = 0;
                return;
            }
            if (!video.getAttribute('src')) video.src = video.dataset.src;
            video.muted = true;
            video.currentTime = 0;
            if (!reduceMotion.matches) {
                var playing = video.play();
                if (playing && playing.catch) playing.catch(function () {});
            }
        }).observe(dialog, { attributes: true, attributeFilter: ['open'] });
    });

    /* ---------- Image fallbacks ---------- */
    // Technology icons come from a CDN; show a monogram if one can't load.
    document.querySelectorAll('.tech-icon img').forEach(function (img) {
        var fail = function () { img.parentElement.classList.add('is-fallback'); };
        if (img.complete && img.naturalWidth === 0) fail();
        else img.addEventListener('error', fail);
    });
    // Project screenshots: show a styled placeholder if the file is missing.
    document.querySelectorAll('[data-shot] img').forEach(function (img) {
        var fail = function () { img.closest('[data-shot]').classList.add('is-missing'); };
        if (img.complete && img.naturalWidth === 0) fail();
        else img.addEventListener('error', fail);
    });

    /* ---------- Pointer spotlight on cards ---------- */
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        document.addEventListener('pointermove', function (event) {
            var card = event.target.closest && event.target.closest('.spotlight');
            if (!card) return;
            var rect = card.getBoundingClientRect();
            card.style.setProperty('--mx', (event.clientX - rect.left) + 'px');
            card.style.setProperty('--my', (event.clientY - rect.top) + 'px');
        }, { passive: true });
    }

    /* ---------- Footer year ---------- */
    document.querySelectorAll('[data-year]').forEach(function (el) {
        el.textContent = new Date().getFullYear();
    });
})();
