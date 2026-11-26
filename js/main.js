/* Scroll choreography. Without GSAP or with reduced motion, the page stays a
   static stack of scenes (html.motion is removed and nothing below runs). */
(() => {
  const root = document.documentElement;
  const { gsap, ScrollTrigger } = window;
  if (!gsap || !ScrollTrigger) {
    root.classList.remove('motion');
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  // Timeline units are 1/100 of the stage height, so durations read as scroll distance.
  const trackLength = (chapter) => parseFloat(getComputedStyle(chapter).getPropertyValue('--len')) - 100;

  // A shaped window that grows from a point: the outer element scales up
  // exponentially (a steady approach) while the picture inside is
  // counter-scaled, so only the window moves and the scene beyond barely does.
  function windowDrawer(win, inner, s0, sceneFrom, extra) {
    const state = { p: 0 };
    const draw = () => {
      const p = state.p;
      const s = s0 * Math.pow(1 / s0, p);
      const scene = Math.min(1, sceneFrom + (1 - sceneFrom) * 1.25 * p);
      win.style.transform = `scale(${s})`;
      inner.style.transform = `scale(${scene / s})`;
      win.style.opacity = Math.min(1, p * 8);
      if (extra) extra(p);
    };
    return { state, draw, reset: () => { win.style.cssText = ''; inner.style.cssText = ''; } };
  }

  function story() {
    const ch = $('.chapter--story');
    const gate = $('.gate', ch);
    const s1 = $('.scene--1', ch);
    const plate1 = $('.plate', s1);
    const rc = $('.scene--reception', ch);

    // Arch window from the gopuram doorway (invocation → reception)
    const arch = $('.portal__arch', rc);
    const portal = windowDrawer($('.portal', rc), $('.portal__inner', rc), 0.03, 0.88, (p) => {
      arch.style.opacity = p < 0.7 ? 1 : Math.max(0, 1 - (p - 0.7) / 0.3);
    });

    // The royal doors use the first 153 units (the invocation text settles at 145).
    // The reception card settles at D + 160 and holds about 0.6 screen; the
    // track ends there, so the stage then scrolls away like a page onto the
    // reception details.
    const D = 153;

    gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: ch, start: 'top top', end: 'bottom bottom', scrub: 0.5, invalidateOnRefresh: true },
    })
      // Royal doors swing open, light floods in, and we step through the doorway
      .to($('.gate__cue', gate), { opacity: 0, y: 12, duration: 10 }, 0)
      .to($('.gate__leaf--l', gate), { rotationY: 104, duration: 90, ease: 'sine.inOut' }, 10)
      .to($('.gate__leaf--r', gate), { rotationY: -104, duration: 90, ease: 'sine.inOut' }, 10)
      .to($$('.gate__shade', gate), { opacity: 0.55, duration: 90 }, 10)
      .to($('.gate__seam', gate), { opacity: 0, duration: 20 }, 10)
      .fromTo($('.gate__glow', gate), { opacity: 0 }, { opacity: 1, duration: 30 }, 10)
      .to($('.gate__glow', gate), { opacity: 0, duration: 45 }, 60)
      .fromTo(plate1, { scale: 1.12 }, { scale: 1, duration: 120 }, 10)
      .to($('.gate__doors', gate), { scale: 1.7, duration: 45, ease: 'power1.in' }, 80)
      .to(gate, { autoAlpha: 0, duration: 35 }, 90)
      .fromTo($$('.s1-copy > *', s1), { opacity: 0, y: 16 },
        { opacity: 1, y: 0, duration: 22, stagger: 6, ease: 'power1.out' }, 105)

      // Through the gopuram doorway into the reception hall, and its card appears
      .to($$('.s1-copy, .scroll-cue', s1), { opacity: 0, y: -28, duration: 30 }, D + 8)
      .set(rc, { visibility: 'visible' }, D + 19)
      .to(plate1, { scale: 1.12, duration: 120 }, D + 20)
      .to(portal.state, { p: 1, duration: 120, onUpdate: portal.draw }, D + 20)
      .fromTo($('.rc-copy', rc), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 30, ease: 'power1.out' }, D + 130)
      .set({}, {}, trackLength(ch));

    portal.draw();
    return () => {
      portal.reset();
      arch.style.cssText = '';
    };
  }

  /* Information sections: one-time reveals */
  function reveals() {
    const drawn = { draw: '#kolam .kolam-line path', venue: '#gopuram path' };
    $$('.info [data-reveal]').forEach((el) => {
      const kind = el.dataset.reveal;
      const from = kind === 'drop' ? { y: -24 } : kind === 'rise' ? { y: 30 } : { y: 18 };
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 96%', once: true } })
        .fromTo(el, { opacity: 0, ...from }, { opacity: 1, y: 0, duration: kind === 'drop' ? 1.2 : 0.9, ease: 'power2.out' });
      const lines = kind === 'draw' ? drawn.draw : el.querySelector('use[href="#gopuram"]') ? drawn.venue : null;
      if (lines) tl.fromTo(lines, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.8, ease: 'power1.inOut' }, 0.2);
    });
  }

  /* Auto-scroll: a tap on the opening screen plays the story, gliding to each
     scene and holding it long enough to read, then drifting through the
     information at reading pace (the same tap starts the music, js/music.js).
     It works on the animated story and on the static page alike (phones with
     reduced motion or battery saver get the static page). Scrolling by hand
     pauses it; the button resumes (or replays from the top). */
  function autoScroll(motion) {
    const ch = $('.chapter--story');
    const btn = $('.autoplay');
    if (!btn) return () => {};
    const PACE = 1; // overall speed of the glides and the reading scroll
    // [timeline unit where the scene has settled, seconds to hold it, speed of the glide into it]
    const STORY = [[150, 3], [315, 6]];
    const GLIDE = 1.37 / PACE; // seconds per screen between scenes
    const READING = 76 * PACE; // px per second through the information
    const WISHES_OUT = 1.15; // speed from the reception scene until its details fill the screen
    const STATIC_HOLD = 4.5; // seconds on each scene of the static page
    const info = $('.info');
    const pageY = (el) => el.getBoundingClientRect().top + scrollY;
    const yOf = (u) => ch.offsetTop + (u * (ch.offsetHeight - innerHeight)) / trackLength(ch);
    const end = () => root.scrollHeight - innerHeight;
    const stops = () => (motion
      ? STORY.map(([u, hold, speed = 1]) => ({ y: yOf(u), hold, speed }))
      : $$('.scene', ch).map((el) => ({ y: Math.min(pageY(el), end()), hold: STATIC_HOLD, speed: 1 })));
    const atStart = () => scrollY < (motion ? yOf(10) : 40);

    let tween = null;
    let timer = 0;
    let playing = false;
    let lastSet = -1;
    const show = (on) => {
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', on ? 'Pause auto-scroll' : 'Play auto-scroll');
    };

    function stop() {
      if (tween) tween.kill();
      clearTimeout(timer);
      tween = null;
      playing = false;
      lastSet = -1;
      show(false);
    }

    function glide(to, secs, ease, then) {
      const pos = { y: scrollY };
      lastSet = scrollY;
      tween = gsap.to(pos, {
        y: to,
        duration: secs,
        ease,
        onUpdate: () => {
          // dragged by hand (e.g. the scrollbar); small differences are rounding or toolbars
          if (Math.abs(scrollY - lastSet) > 40) return stop();
          scrollTo(0, pos.y);
          lastSet = pos.y;
        },
        onComplete: then,
      });
    }

    function step() {
      if (!playing) return;
      const next = stops().find((s) => s.y > scrollY + 2);
      const toInfo = Math.min(pageY(info), end());
      if (next) {
        const screens = (next.y - scrollY) / innerHeight;
        glide(next.y, Math.max(1.9 / PACE, screens * GLIDE) / next.speed, 'sine.inOut', () => { timer = setTimeout(step, next.hold * 1000); });
      } else if (scrollY < toInfo - 2) {
        glide(toInfo, (toInfo - scrollY) / (READING * WISHES_OUT), 'none', step);
      } else if (scrollY < end() - 2) {
        glide(end(), (end() - scrollY) / READING, 'none', stop);
      } else {
        stop();
      }
    }

    // Wait for any coasting from a flick to finish, so the glide doesn't fight it
    function whenStill(then, last = scrollY, tries = 0) {
      timer = setTimeout(() => {
        if (Math.abs(scrollY - last) < 1 || tries > 15) then();
        else whenStill(then, scrollY, tries + 1);
      }, 100);
    }

    function play() {
      stop();
      playing = true;
      show(true);
      if (scrollY >= end() - 2) {
        scrollTo(0, 0);
        timer = setTimeout(step, 600);
      } else {
        whenStill(step);
      }
    }

    btn.hidden = false;
    show(false);
    // The button answers the finger lifting as well as the click: a tap that
    // stops a page still coasting from a flick never becomes a click.
    let pressedAt = 0;
    const toggle = () => (playing ? stop() : play());
    const onBtnDown = () => { pressedAt = Date.now(); };
    const onBtnUp = (e) => {
      if (!pressedAt || Date.now() - pressedAt > 800 || !btn.contains(document.elementFromPoint(e.clientX, e.clientY))) return;
      pressedAt = -1; // handled; skip the click that may follow
      toggle();
    };
    const onButton = () => {
      if (pressedAt === -1) { pressedAt = 0; return; }
      pressedAt = 0;
      toggle();
    };
    btn.addEventListener('pointerdown', onBtnDown);
    btn.addEventListener('pointerup', onBtnUp);
    btn.addEventListener('click', onButton);

    // "Tap to start": a tap on the opening screen (the closed doors, or the
    // first scene of the static page). Pointer events work on every phone,
    // including iPhones, where plain clicks on a picture may never arrive.
    let down = null;
    let lastTap = 0;
    const isControl = (t) => t.closest && t.closest('a, button, input, select, textarea');
    const tap = (e) => {
      if (playing || isControl(e.target) || !atStart() || Date.now() - lastTap < 500) return;
      lastTap = Date.now();
      play();
    };
    const onDown = (e) => { down = { x: e.clientX, y: e.clientY, t: Date.now() }; };
    const onUp = (e) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      const quick = Date.now() - down.t < 800;
      down = null;
      if (moved < 12 && quick) tap(e);
    };
    addEventListener('pointerdown', onDown, { passive: true });
    addEventListener('pointerup', onUp, { passive: true });
    addEventListener('click', tap); // older browsers without pointer events

    const cue = !motion && $('.scroll-cue span');
    const cueText = cue && cue.textContent;
    if (cue) cue.textContent = 'Tap to start';

    // Scrolling by hand pauses it: the wheel, a real drag (a tap that wobbles
    // a few pixels does not count) or the scrolling keys
    let touch = null;
    const onTouchStart = (e) => { touch = e.touches[0] && { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
    const onTouchMove = (e) => {
      if (!playing || !touch || !e.touches[0]) return;
      if (Math.hypot(e.touches[0].clientX - touch.x, e.touches[0].clientY - touch.y) > 10) stop();
    };
    const onWheel = () => { if (playing) stop(); };
    const KEYS = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '];
    const onKey = (e) => { if (playing && KEYS.includes(e.key) && !isControl(e.target)) stop(); };
    addEventListener('touchstart', onTouchStart, { passive: true });
    addEventListener('touchmove', onTouchMove, { passive: true });
    addEventListener('wheel', onWheel, { passive: true });
    addEventListener('keydown', onKey);

    return () => {
      stop();
      btn.removeEventListener('pointerdown', onBtnDown);
      btn.removeEventListener('pointerup', onBtnUp);
      btn.removeEventListener('click', onButton);
      removeEventListener('pointerdown', onDown);
      removeEventListener('pointerup', onUp);
      removeEventListener('click', tap);
      removeEventListener('touchstart', onTouchStart);
      removeEventListener('touchmove', onTouchMove);
      removeEventListener('wheel', onWheel);
      removeEventListener('keydown', onKey);
      if (cue) cue.textContent = cueText;
      btn.hidden = true;
    };
  }

  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    root.classList.add('motion');
    const undo = story();
    reveals();
    const undoAuto = autoScroll(true);
    return () => {
      undoAuto();
      undo();
      root.classList.remove('motion');
    };
  });
  gsap.matchMedia().add('(prefers-reduced-motion: reduce)', () => {
    root.classList.remove('motion');
    return autoScroll(false);
  });

  if (document.fonts) document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
