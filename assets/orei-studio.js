/* Orei estudio: animaciones de la página de inicio (GSAP + ScrollTrigger + Lenis + Three.js). */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var headH = function () { return parseFloat(getComputedStyle(document.body).getPropertyValue('--header-height')) || 0; };
  var lenis = null;
  var refreshPf = function () {};

  /* ---------- portafolio: filtros y carrusel nativo ---------- */
  function portfolio() {
    var track = $('#oxPfTrack');
    if (!track) return;
    var step = function (d) { var w = track.querySelector('.work:not([hidden])'); if (w) track.scrollBy({ left: d * (w.offsetWidth + 18), behavior: reduce ? 'auto' : 'smooth' }); };
    var prev = $('#oxPfPrev'), next = $('#oxPfNext');
    if (prev) prev.addEventListener('click', function () { step(-1); });
    if (next) next.addEventListener('click', function () { step(1); });
    track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    });
    var filters = $('#oxPfFilters');
    if (filters) filters.addEventListener('click', function (e) {
      var b = e.target.closest('.ox-chip'); if (!b) return;
      $$('.ox-chip', filters).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      var f = b.getAttribute('data-f');
      $$('.work', track).forEach(function (w) { w.hidden = !(f === 'todo' || (' ' + w.getAttribute('data-cats') + ' ').indexOf(' ' + f + ' ') > -1); });
      track.scrollLeft = 0;
      refreshPf();
    });
  }

  /* ---------- hero 3D ---------- */
  function hero3D() {
    var canvas = $('#oxGl');
    if (!canvas || !window.THREE) return;
    var hero = canvas.closest('.hero');
    var THREE = window.THREE, renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return; }
    hero.classList.add('gl');
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    var scene = new THREE.Scene();
    scene.background = new THREE.Color(0x191715);
    scene.fog = new THREE.Fog(0x191715, 7.5, 15);
    var cam = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
    var ring = new THREE.Group(), world = new THREE.Group();
    world.add(ring); scene.add(world);
    scene.add(new THREE.AmbientLight(0xffffff, 1.1));
    var key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(3, 4, 6); scene.add(key);
    var rim = new THREE.DirectionalLight(0xffb59e, 1.4); rim.position.set(-5, -2, -3); scene.add(rim);

    var imgs = (canvas.getAttribute('data-imgs') || '').split('|').filter(Boolean);
    if (imgs.length < 6) imgs = imgs.concat(imgs, imgs).slice(0, 12);
    var R = 4.1, N = imgs.length, loader = new THREE.TextureLoader();
    var cardW = (Math.PI * 2 * R / N) * 0.84, cardH = cardW * 1.22;
    imgs.forEach(function (url, i) {
      var g = new THREE.PlaneGeometry(cardW, cardH, 28, 1);
      var p = g.attributes.position, a0 = i / N * Math.PI * 2;
      for (var v = 0; v < p.count; v++) { var x = p.getX(v), a = a0 + x / R; p.setXYZ(v, Math.sin(a) * R, p.getY(v) + (i % 2 ? 0.28 : -0.28), Math.cos(a) * R); }
      g.computeVertexNormals();
      var tex = loader.load(url, function (t) {
        t.colorSpace = THREE.SRGBColorSpace;
        var ia = t.image.width / t.image.height, ca = cardW / cardH;
        if (ia > ca) { t.repeat.set(ca / ia, 1); t.offset.set((1 - ca / ia) / 2, 0); } else { t.repeat.set(1, ia / ca); t.offset.set(0, (1 - ia / ca) / 2); }
        t.needsUpdate = true;
      });
      tex.anisotropy = 4;
      ring.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })));
    });

    var sc = document.createElement('canvas'); sc.width = sc.height = 512;
    var sg = sc.getContext('2d');
    var drawSeal = function () { sg.fillStyle = '#D2412A'; sg.fillRect(0, 0, 512, 512); sg.strokeStyle = '#F4EEE3'; sg.lineWidth = 18; sg.strokeRect(40, 40, 432, 432); sg.fillStyle = '#F4EEE3'; sg.font = '800 330px "Shippori Mincho", serif'; sg.textAlign = 'center'; sg.textBaseline = 'middle'; sg.fillText('印', 256, 276); };
    drawSeal();
    var sealTex = new THREE.CanvasTexture(sc); sealTex.colorSpace = THREE.SRGBColorSpace;
    var side = new THREE.MeshStandardMaterial({ color: 0xC23A25, roughness: 0.55, metalness: 0.05 });
    var face = new THREE.MeshStandardMaterial({ map: sealTex, roughness: 0.6 });
    var seal = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.1, 2.1), [side, side, side, side, face, face]);
    world.add(seal);
    if (document.fonts) document.fonts.ready.then(function () { drawSeal(); sealTex.needsUpdate = true; });

    var W = 0, H = 0, narrow = false;
    var size = function () { W = canvas.clientWidth; H = canvas.clientHeight; if (!W || !H) return; renderer.setSize(W, H, false); cam.aspect = W / H; narrow = W / H < 1.05; cam.fov = narrow ? 52 : 34; cam.updateProjectionMatrix(); };
    new ResizeObserver(size).observe(canvas); size();

    var st = { rot: 0, vel: 0, tx: 0, ty: 0, mx: 0, my: 0, prog: 0, intro: reduce ? 1 : 0 };
    var drag = null;
    hero.addEventListener('pointermove', function (e) { var r = hero.getBoundingClientRect(); st.tx = ((e.clientX - r.left) / W - 0.5); st.ty = ((e.clientY - r.top) / H - 0.5); if (drag !== null) { st.vel += (e.clientX - drag) * 0.00028; drag = e.clientX; } });
    hero.addEventListener('pointerdown', function (e) { if (e.target.closest('a,button')) return; drag = e.clientX; });
    window.addEventListener('pointerup', function () { drag = null; });
    if (!reduce && window.gsap) window.gsap.to(st, { intro: 1, duration: 2.4, ease: 'expo.out', delay: 0.15 });
    if (window.ScrollTrigger && !reduce) window.ScrollTrigger.create({ trigger: hero, start: 'top top', end: 'bottom top', onUpdate: function (s) { st.prog = s.progress; st.vel += s.getVelocity() * 0.0000035; } });

    var visible = true, raf = 0, last = performance.now();
    var loop = function (now) {
      raf = 0;
      if (!visible || document.hidden) return;
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      st.mx += (st.tx - st.mx) * 0.05; st.my += (st.ty - st.my) * 0.05;
      st.vel *= 0.94;
      st.rot += (reduce ? 0 : 0.11 * dt) + st.vel;
      var k = st.intro;
      ring.rotation.y = st.rot + (1 - k) * 2.2;
      ring.scale.setScalar(0.6 + 0.4 * k);
      world.rotation.x = 0.2 + st.my * 0.18 - st.prog * 0.25;
      world.rotation.z = -0.07 + st.mx * 0.05;
      world.position.x = narrow ? 0 : 2.6;
      world.position.y = (narrow ? 2.5 : 0.15) + st.prog * 1.6;
      seal.rotation.y = -st.rot * 1.6 + st.mx * 0.8;
      seal.rotation.x = 0.35 + st.my * 0.4 + Math.sin(now * 0.0007) * 0.08;
      seal.position.y = Math.sin(now * 0.0011) * 0.12;
      seal.scale.setScalar(k);
      cam.position.set(st.mx * 0.8, 0.3 - st.my * 0.5, (narrow ? 13 : 11.2) - st.prog * 3 + (1 - k) * 3);
      cam.lookAt(narrow ? 0 : 1.6, narrow ? -0.4 : 0, 0);
      renderer.render(scene, cam);
      if (!reduce || st.vel > 1e-4) raf = requestAnimationFrame(loop);
    };
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible && !raf) { last = performance.now(); loop(last); } }).observe(canvas);
    document.addEventListener('visibilitychange', function () { if (!document.hidden && visible && !raf) { last = performance.now(); loop(last); } });
    loop(performance.now());
    if (reduce) setTimeout(function () { loop(performance.now()); }, 800);
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); hero.classList.remove('gl'); });
  }

  /* ---------- texto palabra por palabra ---------- */
  function split(el) {
    var txt = el.textContent.trim();
    el.setAttribute('aria-label', txt);
    el.innerHTML = txt.split(/\s+/).map(function (w) { return '<span class="ox-w" aria-hidden="true"><span>' + w.replace(/</g, '&lt;') + '</span></span>'; }).join(' ');
    return el.querySelectorAll('.ox-w>span');
  }

  function motion() {
    var gsap = window.gsap, ST = window.ScrollTrigger;
    gsap.registerPlugin(ST);
    gsap.defaults({ ease: 'power3.out', duration: 0.9 });
    if (window.Lenis) {
      lenis = new window.Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.9 });
      lenis.on('scroll', ST.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
    }
    $$('.ox a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var t = document.querySelector(a.getAttribute('href')); if (!t) return;
        e.preventDefault();
        if (lenis) lenis.scrollTo(t, { offset: -headH(), duration: 1.4 }); else t.scrollIntoView();
      });
    });

    var hero = $('.ox .hero');
    if (hero) {
      var h1 = $('h1', hero);
      var tl = gsap.timeline({ delay: 0.35 });
      if (h1) tl.from(split(h1), { yPercent: 110, duration: 1.1, stagger: 0.07, ease: 'power4.out' });
      tl.from($$('[data-rise]', hero), { y: 24, autoAlpha: 0, stagger: 0.1, duration: 0.9 }, '-=.6');
    }
    $$('.ox [data-split]').forEach(function (el) {
      if (el.closest('.hero')) return;
      gsap.from(split(el), { yPercent: 110, duration: 1, stagger: 0.05, ease: 'power4.out', scrollTrigger: { trigger: el, start: 'top 84%', once: true } });
    });
    $$('.ox [data-rise]').forEach(function (el) {
      if (el.closest('.hero')) return;
      gsap.from(el, { y: 30, autoAlpha: 0, duration: 0.9, scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
    });
    var svc = $('.ox .svc__grid');
    if (svc) gsap.from($$('[data-card]', svc), { y: 60, autoAlpha: 0, duration: 1, stagger: 0.09, scrollTrigger: { trigger: svc, start: 'top 82%', once: true } });

    /* historia */
    var story = $('.ox .story');
    if (story) {
      var frames = $$('.story__frame', story), steps = $$('.ox-step', story);
      if (frames.length > 1) {
        gsap.set(frames.slice(1), { autoAlpha: 0, y: 60, scale: 0.94 });
        var n = frames.length;
        var stl = gsap.timeline({ scrollTrigger: { trigger: story, start: 'top top', end: 'bottom bottom', scrub: 1, onUpdate: function (s) { var i = Math.min(n - 1, Math.floor(s.progress * n * 1.0001)); steps.forEach(function (x, j) { x.classList.toggle('on', j === i); }); } } });
        stl.to($('.story__bar i', story), { scaleX: 1, ease: 'none', duration: n }, 0);
        for (var i = 0; i < n - 1; i++) {
          stl.to(frames[i], { autoAlpha: 0, y: -50, scale: 0.96, ease: 'power2.in', duration: 0.5 }, i + 0.6);
          stl.to(frames[i + 1], { autoAlpha: 1, y: 0, scale: 1, ease: 'power3.out', duration: 0.6 }, i + 0.95);
          var main = $('.story__main', frames[i + 1]);
          if (main) stl.from(main, { rotation: -8, yPercent: 12, ease: 'power3.out', duration: 0.6 }, i + 0.95);
          var l = $('.story__side--l', frames[i + 1]), r = $('.story__side--r', frames[i + 1]), chip = $('.story__chip', frames[i + 1]);
          if (l) stl.from(l, { xPercent: -60, autoAlpha: 0, duration: 0.6 }, i + 1.05);
          if (r) stl.from(r, { xPercent: 60, autoAlpha: 0, duration: 0.6 }, i + 1.05);
          if (chip) stl.from(chip, { y: -20, autoAlpha: 0, duration: 0.4 }, i + 1.35);
        }
      }
    }

    var mm = gsap.matchMedia();
    /* portafolio horizontal */
    var pf = $('.ox .pf'), track = $('#oxPfTrack');
    if (pf && track) mm.add('(min-width: 900px)', function () {
      pf.classList.add('pinned');
      var dist = function () { return Math.max(0, track.scrollWidth - window.innerWidth); };
      var K = 0.65; var len = function () { return Math.round(dist() * K); };
      var setH = function () { pf.style.height = (len() + window.innerHeight) + 'px'; };
      setH();
      var tw = gsap.to(track, { x: function () { return -dist(); }, ease: 'none', scrollTrigger: { trigger: pf, start: function () { return 'top ' + headH(); }, end: function () { return '+=' + len(); }, scrub: 0.5, invalidateOnRefresh: true, onRefreshInit: setH } });
      $$('.work', track).forEach(function (w) {
        gsap.from($('.work__in', w), { rotateY: -18, z: -120, autoAlpha: 0.4, ease: 'none', scrollTrigger: { trigger: w, containerAnimation: tw, start: 'left 100%', end: 'left 55%', scrub: true } });
      });
      refreshPf = function () { ST.refresh(); if (lenis) lenis.scrollTo(pf, { offset: -headH(), duration: 0.8 }); };
      return function () { pf.classList.remove('pinned'); pf.style.height = ''; gsap.set(track, { x: 0 }); refreshPf = function () {}; };
    });
    if (fine) $$('.ox .work__in').forEach(function (c) {
      var rx = gsap.quickTo(c, 'rotationX', { duration: 0.5 }), ry = gsap.quickTo(c, 'rotationY', { duration: 0.5 });
      c.addEventListener('pointermove', function (e) { var r = c.getBoundingClientRect(); ry(((e.clientX - r.left) / r.width - 0.5) * 12); rx(-((e.clientY - r.top) / r.height - 0.5) * 12); });
      c.addEventListener('pointerleave', function () { rx(0); ry(0); });
    });

    /* parallax por velocidad */
    mm.add('(min-width: 861px)', function () {
      $$('.ox [data-speed]').forEach(function (el) {
        var sp = parseFloat(el.getAttribute('data-speed'));
        gsap.fromTo(el, { y: function () { return -sp * window.innerHeight * 0.5; } }, { y: function () { return sp * window.innerHeight * 0.5; }, ease: 'none', scrollTrigger: { trigger: el.closest('section') || el, start: 'top bottom', end: 'bottom top', scrub: 1.2, invalidateOnRefresh: true } });
      });
    });
    mm.add('(max-width: 860px)', function () {
      $$('.ox .why__stage [data-speed]').forEach(function (el) {
        var sp = parseFloat(el.getAttribute('data-speed'));
        gsap.fromTo(el, { y: -sp * 220 }, { y: sp * 220, ease: 'none', scrollTrigger: { trigger: el.closest('.why__stage'), start: 'top bottom', end: 'bottom top', scrub: 1 } });
      });
    });
    var proc = $('.ox .proc__grid');
    if (proc) {
      gsap.from($$('[data-pstep]', proc), { autoAlpha: 0, scale: 0.9, duration: 1, stagger: 0.12, scrollTrigger: { trigger: proc, start: 'top 80%', once: true } });
      var line = $('.proc__line i', proc);
      if (line) gsap.to(line, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: proc, start: 'top 75%', end: 'bottom 60%', scrub: 1 } });
      gsap.from($$('.proc__dot', proc), { scale: 0, rotation: -45, stagger: 0.12, duration: 0.7, ease: 'back.out(1.6)', scrollTrigger: { trigger: proc, start: 'top 78%', once: true } });
    }
    var whyStage = $('.ox .why__stage');
    if (whyStage) gsap.from($$('.ox-fl', whyStage), { scale: 0.6, autoAlpha: 0, duration: 1.1, stagger: 0.08, ease: 'power4.out', scrollTrigger: { trigger: whyStage, start: 'top 75%', once: true } });

    if (fine) $$('.ox [data-mouse-parallax]').forEach(function (sec) {
      var set = $$('[data-depth]', sec).map(function (l) { return { d: parseFloat(l.getAttribute('data-depth')), x: gsap.quickTo(l, 'x', { duration: 0.8 }), y: gsap.quickTo(l, 'y', { duration: 0.8 }) }; });
      sec.addEventListener('pointermove', function (e) { var r = sec.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; set.forEach(function (s) { s.x(x * s.d); s.y(y * s.d); }); });
      sec.addEventListener('pointerleave', function () { set.forEach(function (s) { s.x(0); s.y(0); }); });
    });

    var stamp = $('.ox .stamp');
    if (stamp) gsap.fromTo(stamp, { scale: 1.7, rotation: -26, autoAlpha: 0 }, { scale: 1, rotation: -8, autoAlpha: 1, duration: 0.55, ease: 'power4.in', scrollTrigger: { trigger: stamp.closest('section'), start: 'top 62%', once: true }, onComplete: function () { gsap.fromTo(stamp, { scale: 0.96 }, { scale: 1, duration: 0.5 }); } });

    if (fine) $$('.ox .magnet').forEach(function (b) {
      var x = gsap.quickTo(b, 'x', { duration: 0.45 }), y = gsap.quickTo(b, 'y', { duration: 0.45 });
      b.addEventListener('pointermove', function (e) { var r = b.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * 0.22); y((e.clientY - r.top - r.height / 2) * 0.3); });
      b.addEventListener('pointerleave', function () { x(0); y(0); });
    });

    window.addEventListener('load', function () { ST.refresh(); });
    if (document.fonts) document.fonts.ready.then(function () { ST.refresh(); });
  }


  /* ---------- galería de cada proyecto ---------- */
  function lightbox() {
    var lb = $('#oxLb'); if (!lb || !lb.showModal) return;
    var track = $('#oxLbTrack'), thumbs = $('#oxLbThumbs'), count = $('#oxLbCount');
    var urls = [], cur = 0;
    var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var go = function (i, smooth) {
      cur = Math.max(0, Math.min(urls.length - 1, i));
      var sl = track.children[cur]; if (sl) track.scrollTo({ left: sl.offsetLeft, behavior: smooth && !reduce ? 'smooth' : 'auto' });
      $$('button', thumbs).forEach(function (b, j) { b.setAttribute('aria-current', j === cur ? 'true' : 'false'); if (j === cur) b.scrollIntoView({ block: 'nearest', inline: 'center' }); });
      count.textContent = (cur + 1) + ' de ' + urls.length;
    };
    var open = function (w) {
      opener = w;
      urls = (w.getAttribute('data-gallery') || '').split('|').filter(Boolean);
      if (!urls.length) return;
      var title = w.getAttribute('data-title') || '';
      $('#oxLbTitle').textContent = title;
      $('#oxLbAbout').textContent = w.getAttribute('data-about') || '';
      track.innerHTML = urls.map(function (u, i) { return '<figure class="ox-lb__slide" style="margin:0"><img src="' + esc(u) + '" alt="' + esc(title) + ' ' + (i + 1) + '" loading="' + (i < 2 ? 'eager' : 'lazy') + '"></figure>'; }).join('');
      thumbs.innerHTML = urls.length > 1 ? urls.map(function (u, i) { return '<button type="button" aria-label="Imagen ' + (i + 1) + '"><img src="' + esc(u) + '" alt="" loading="lazy"></button>'; }).join('') : '';
      $('#oxLbPrev').hidden = $('#oxLbNext').hidden = urls.length < 2;
      if (lenis) lenis.stop();
      lb.showModal();
      go(0, false);
      track.focus();
    };
    var opener = null;
    var close = function () { lb.close(); };
    lb.addEventListener('close', function () {
      track.innerHTML = '';
      var pin = $('.ox .pf__pin'); if (pin) pin.scrollLeft = 0;
      var y = window.scrollY;
      if (opener) opener.focus({ preventScroll: true });
      window.scrollTo(0, y);
      if (lenis) { lenis.scrollTo(y, { immediate: true, force: true }); lenis.start(); }
      if (window.ScrollTrigger) window.ScrollTrigger.update();
    });
    $('#oxLbClose').addEventListener('click', close);
    $('#oxLbPrev').addEventListener('click', function () { go(cur - 1, true); });
    $('#oxLbNext').addEventListener('click', function () { go(cur + 1, true); });
    thumbs.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) go($$('button', thumbs).indexOf(b), true); });
    lb.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1, true); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1, true); } });
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target.classList.contains('ox-lb__slide')) close(); });
    var t; track.addEventListener('scroll', function () { clearTimeout(t); t = setTimeout(function () { var i = Math.round(track.scrollLeft / track.clientWidth); if (i !== cur) { cur = i; $$('button', thumbs).forEach(function (b, j) { b.setAttribute('aria-current', j === cur ? 'true' : 'false'); }); count.textContent = (cur + 1) + ' de ' + urls.length; } }, 80); }, { passive: true });
    $$('.ox .work').forEach(function (w) {
      w.addEventListener('click', function (e) { if (e.target.closest('a')) return; open(w); });
      w.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(w); } });
    });
  }

  function start() {
    portfolio();
    var story = $('.ox .story');
    if (reduce || !window.gsap || !window.ScrollTrigger || window.Shopify && window.Shopify.designMode) {
      if (story) story.classList.add('static');
    } else {
      try { motion(); } catch (e) { console.error(e); if (story) story.classList.add('static'); }
    }
    try { hero3D(); } catch (e) { console.error(e); }
    try { lightbox(); } catch (e) { console.error(e); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
