/*
  Orei · Movimiento
  - <orei-parallax>: mueve los hijos con [data-orei-speed] según el scroll y, con [data-orei-tilt], inclina con el mouse.
  - <orei-steps>: línea de tiempo de "Cómo funciona" que avanza con el scroll y activa cada paso.
  - Revelado suave de los títulos de las secciones Orei.
  Todo se desactiva con "prefers-reduced-motion: reduce".
*/
(() => {
  if (window.OreiMotion) return;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const items = new Set();
  let ticking = false;

  const frame = () => {
    ticking = false;
    const vh = window.innerHeight;
    items.forEach((item) => item.update(vh));
  };
  const request = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(frame);
  };

  // Horizon hace scroll dentro de .page-wrapper en escritorio, no en la ventana:
  // escuchamos el scroll de cualquier contenedor en fase de captura.
  document.addEventListener('scroll', request, { passive: true, capture: true });
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', request);

  window.OreiMotion = {
    add(item) { items.add(item); request(); },
    remove(item) { items.delete(item); },
    request,
    reduce,
  };

  const watch = (el) => {
    const io = new IntersectionObserver(
      ([entry]) => {
        el.visible = entry.isIntersecting;
        if (el.visible) request();
      },
      { rootMargin: '120px 0px' }
    );
    io.observe(el);
    return io;
  };

  class OreiParallax extends HTMLElement {
    connectedCallback() {
      if (reduce.matches || this.hasAttribute('data-static')) return;
      this.targets = [...this.querySelectorAll('[data-orei-speed]')];
      this.tilt = this.querySelector('[data-orei-tilt]');
      this.visible = false;
      this.io = watch(this);
      window.OreiMotion.add(this);

      if (this.tilt && finePointer.matches) {
        this.onMove = (event) => {
          const r = this.tilt.getBoundingClientRect();
          const x = (event.clientX - (r.left + r.width / 2)) / r.width;
          const y = (event.clientY - (r.top + r.height / 2)) / r.height;
          const clamp = (v) => Math.max(-1, Math.min(1, v));
          this.tilt.style.setProperty('--orei-ry', (clamp(x) * 7).toFixed(2) + 'deg');
          this.tilt.style.setProperty('--orei-rx', (clamp(y) * -5).toFixed(2) + 'deg');
        };
        this.onLeave = () => {
          this.tilt.style.setProperty('--orei-ry', '0deg');
          this.tilt.style.setProperty('--orei-rx', '0deg');
        };
        this.addEventListener('pointermove', this.onMove);
        this.addEventListener('pointerleave', this.onLeave);
      }
    }

    disconnectedCallback() {
      if (this.io) this.io.disconnect();
      window.OreiMotion.remove(this);
      if (this.onMove) {
        this.removeEventListener('pointermove', this.onMove);
        this.removeEventListener('pointerleave', this.onLeave);
      }
    }

    update(vh) {
      if (!this.visible) return;
      const r = this.getBoundingClientRect();
      const p = (r.top + r.height / 2 - vh / 2) / vh;
      for (const t of this.targets) {
        const speed = parseFloat(t.dataset.oreiSpeed) || 0;
        t.style.setProperty('--orei-py', (-p * speed).toFixed(2) + 'px');
      }
    }
  }

  class OreiSteps extends HTMLElement {
    connectedCallback() {
      this.timeline = this.querySelector('.orei-process__timeline');
      this.steps = [...this.querySelectorAll('.orei-process__step')];
      this.nodes = this.steps.map((s) => s.querySelector('.orei-process__num'));
      this.track = this.querySelector('.orei-process__track');
      this.count = this.querySelector('[data-orei-count]');
      this.big = this.querySelector('[data-orei-big]');
      this.active = -2;

      if (reduce.matches || !this.timeline || !this.steps.length || this.dataset.animate === 'false') {
        this.classList.add('is-static');
        return;
      }

      this.classList.add('is-enhanced');
      this.visible = false;
      this.io = watch(this);
      window.OreiMotion.add(this);
    }

    disconnectedCallback() {
      if (this.io) this.io.disconnect();
      window.OreiMotion.remove(this);
    }

    setActive(index) {
      if (index === this.active) return;
      this.active = index;
      this.steps.forEach((step, i) => {
        step.classList.toggle('is-active', i <= index);
        step.classList.toggle('is-current', i === index);
      });
      const label = String(Math.max(index, 0) + 1).padStart(2, '0');
      if (this.count) this.count.textContent = label;
      if (this.big && this.big.textContent !== label) {
        this.big.textContent = label;
        this.big.classList.remove('is-swapping');
        void this.big.offsetWidth;
        this.big.classList.add('is-swapping');
      }
    }

    update(vh) {
      if (!this.visible) return;
      const anchor = vh * 0.58;
      const box = this.timeline.getBoundingClientRect();
      const centers = this.nodes.map((n) => {
        const r = n.getBoundingClientRect();
        return r.top + r.height / 2;
      });
      const first = centers[0];
      const last = centers[centers.length - 1];
      const span = last - first;

      if (this.track) {
        const top = Math.round(first - box.top);
        const height = Math.round(Math.max(span, 0));
        if (this.trackTop !== top || this.trackHeight !== height) {
          this.trackTop = top;
          this.trackHeight = height;
          this.track.style.top = top + 'px';
          this.track.style.height = height + 'px';
        }
      }

      const progress = span > 0 ? (anchor - first) / span : anchor >= first ? 1 : 0;
      this.style.setProperty('--orei-progress', Math.max(0, Math.min(1, progress)).toFixed(4));
      this.setActive(centers.filter((c) => c <= anchor).length - 1);
    }
  }

  if (!customElements.get('orei-parallax')) customElements.define('orei-parallax', OreiParallax);
  if (!customElements.get('orei-steps')) customElements.define('orei-steps', OreiSteps);

  /* Revelado de títulos de secciones Orei (excepto portada) */
  const revealHeads = () => {
    if (reduce.matches || !('IntersectionObserver' in window)) return;
    const heads = document.querySelectorAll('.orei-section:not(.orei-hero) .orei-head:not(.is-revealed)');
    if (!heads.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-revealed');
          io.unobserve(entry.target);
        });
      },
      { threshold: 0.2, rootMargin: '0px 0px -8% 0px' }
    );
    heads.forEach((head) => {
      const r = head.getBoundingClientRect();
      if (r.top < window.innerHeight) {
        head.classList.add('is-revealed');
        return;
      }
      head.classList.add('orei-reveal');
      io.observe(head);
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', revealHeads);
  } else {
    revealHeads();
  }
  document.addEventListener('shopify:section:load', revealHeads);
})();
