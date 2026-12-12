/* Loaded in <head> (blocking, tiny) so it runs before the first render:
   - flags JS and View Transition support on <html>
   - tells cross-document view transitions which direction to slide. */
(function () {
    var root = document.documentElement;
    var supportsVT = 'CSSViewTransitionRule' in window;
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    root.classList.add('js');
    root.classList.add(supportsVT ? 'has-vt' : 'no-vt');

    // Pages in reading order; the slide direction follows this order.
    var ORDER = { home: 0, projects: 1, skills: 2 };

    function pageOf(url) {
        var file = new URL(url, location.href).pathname.split('/').pop() || 'index.html';
        if (file.indexOf('projects') === 0) return 'projects';
        if (file.indexOf('skills') === 0) return 'skills';
        if (file.indexOf('index') === 0) return 'home';
        return null;
    }
    window.__pageOf = pageOf;
    window.__pageOrder = ORDER;

    if (supportsVT) {
        window.addEventListener('pagereveal', function (event) {
            var vt = event.viewTransition;
            var activation = window.navigation && window.navigation.activation;
            if (!vt || !activation || !activation.from || !vt.types) return;
            var from = ORDER[pageOf(activation.from.url)];
            var to = ORDER[pageOf(activation.entry.url)];
            if (from === undefined || to === undefined || from === to) return;
            vt.types.add(to > from ? 'forward' : 'back');
        });
    } else if (!reduceMotion) {
        // Fallback entrance animation; main.js removes the class afterwards.
        root.classList.add('is-entering');
    }
})();
