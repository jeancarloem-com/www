/*! Fonte: https://github.com/sitiojeancarloem/blog | Autor: Jean Carlo EM — https://www.jeancarloem.com | Licença: MPL-2.0 — https://mozilla.org/MPL/2.0/ — código aberto, sem garantia. */
export function setupShowcase(root, random = Math.random) {
    const track = root.querySelector('.jcem-showcase__track');
    const controls = root.querySelector('.jcem-showcase__controls');
    if (!track || !controls || root.dataset.ready)
        return;
    const cards = Array.from(track.children);
    const hero = root.dataset.showcase === 'hero';
    const limit = Number(root.dataset.limit);
    const batch = !hero && Number.isSafeInteger(limit) && limit > 0 ? limit : 1;
    if (!hero) {
        for (let i = cards.length - 1; i > 0; i--) {
            const j = Math.floor(random() * (i + 1));
            [cards[i], cards[j]] = [cards[j], cards[i]];
        }
        track.append(...cards);
    }
    const total = Math.ceil(cards.length / batch);
    if (total < 2)
        return;
    root.dataset.ready = 'true';
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const delay = Number(root.dataset.interval);
    const timed = Number.isInteger(delay) && delay >= 5000 && delay <= 120000;
    const play = controls.querySelector('[data-play]');
    const indicator = controls.querySelector('output');
    let current = 0;
    let playing = timed && !reduced.matches;
    let timer = 0;
    let hovered = false;
    const schedule = () => {
        window.clearTimeout(timer);
        play.textContent = playing ? 'Pausar' : 'Iniciar';
        indicator.setAttribute('aria-live', playing ? 'off' : 'polite');
        if (playing && !hovered && !document.hidden)
            timer = window.setTimeout(() => show(current + 1), delay);
    };
    const show = (index) => {
        current = (index + total) % total;
        cards.forEach((card, i) => {
            const inactive = Math.floor(i / batch) !== current;
            if (hero) {
                card.inert = inactive;
                card.setAttribute('aria-hidden', String(inactive));
            }
            else
                card.hidden = inactive;
        });
        track.scrollLeft = 0;
        indicator.textContent = `${current + 1} / ${total}`;
        schedule();
    };
    const advance = (step) => { playing = false; show(current + step); };
    controls.hidden = false;
    play.hidden = !timed;
    if (root.dataset.controls === 'top')
        root.prepend(controls);
    if (root.dataset.controls === 'hidden')
        controls.classList.add('jcem-showcase__reveal');
    controls.querySelector('[data-prev]').addEventListener('click', () => advance(-1));
    controls.querySelector('[data-next]').addEventListener('click', () => advance(1));
    play.addEventListener('click', () => { playing = !playing; schedule(); });
    root.addEventListener('keydown', e => {
        var _a;
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')
            return;
        if (!e.target.closest('a,button'))
            return;
        e.preventDefault();
        advance(e.key === 'ArrowRight' ? 1 : -1);
        if (e.target.closest('[hidden],[inert]'))
            (_a = track.querySelector(':scope > :not([hidden],[inert]) a')) === null || _a === void 0 ? void 0 : _a.focus();
    });
    root.addEventListener('focusin', e => { if (e.target !== play) {
        playing = false;
        schedule();
    } });
    root.addEventListener('mouseenter', () => { hovered = true; schedule(); });
    root.addEventListener('mouseleave', () => { hovered = false; schedule(); });
    reduced.addEventListener('change', () => { if (reduced.matches) {
        playing = false;
        schedule();
    } });
    document.addEventListener('visibilitychange', schedule);
    show(0);
}
document.querySelectorAll('[data-showcase]').forEach(root => setupShowcase(root));
