/* Studio : socle commun des sites haut de gamme.
   A charger APRES vendor/gsap.min.js, vendor/ScrollTrigger.min.js, vendor/SplitText.min.js, vendor/lenis.min.js.
   - Lenis (defilement fluide) synchronise avec ScrollTrigger, expose en window.__lenis.
   - Respecte prefers-reduced-motion : pas de Lenis, animations raccourcies.
   - window.STUDIO.ready(fn) : lance fn une fois les polices chargees (evite les sauts de SplitText).
   - Revelations declaratives (facultatives) :
       data-reveal="fade|up|lines|chars|mask|clip"  [data-delay="0.2"]
   - Parallaxe declarative : data-parallax="0.15" (fraction de la hauteur, negatif = sens inverse).
   - Mode capture (?capture=1) : utilise par l'outil de controle, ne change rien au rendu. */
(function () {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const capture = new URLSearchParams(location.search).has("capture");
  gsap.registerPlugin(ScrollTrigger, ...(window.SplitText ? [SplitText] : []), ...(window.CustomEase ? [CustomEase] : []));
  if (window.CustomEase) {
    CustomEase.create("studio", "0.16, 1, 0.3, 1");      // expo-out doux, la courbe maison
    CustomEase.create("studioInOut", "0.76, 0, 0.24, 1"); // pour les rideaux et transitions
  }
  gsap.defaults({ ease: window.CustomEase ? "studio" : "expo.out", duration: reduce ? 0.01 : 1.2 });

  let lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  window.__lenis = lenis;
  // Defilement immediat utilisable par l'outil de capture.
  window.__scrollTo = (y) => { if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y); ScrollTrigger.update(); };

  const queue = [];
  let ready = false;
  window.STUDIO = { reduce, capture, lenis, ready(fn) { ready ? fn() : queue.push(fn); } };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
    ready = true;
    declaratif();
    queue.splice(0).forEach((fn) => fn());
    ScrollTrigger.refresh();
    document.documentElement.classList.add("is-ready");
  });

  function declaratif() {
    document.querySelectorAll("[data-reveal]").forEach((el) => {
      const kind = el.dataset.reveal, delay = parseFloat(el.dataset.delay || 0);
      const st = { trigger: el, start: "top 85%", once: true };
      if (reduce) { gsap.set(el, { autoAlpha: 1 }); return; }
      if ((kind === "lines" || kind === "chars") && window.SplitText) {
        const split = SplitText.create(el, { type: kind === "chars" ? "lines,chars" : "lines", mask: "lines", autoSplit: true,
          onSplit: (s) => gsap.from(kind === "chars" ? s.chars : s.lines, { yPercent: 110, stagger: kind === "chars" ? 0.018 : 0.09, delay, scrollTrigger: st }) });
        gsap.set(el, { autoAlpha: 1 });
        return split;
      }
      if (kind === "mask" || kind === "clip") {
        gsap.fromTo(el, { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.6, ease: window.CustomEase ? "studioInOut" : "power4.inOut", delay, scrollTrigger: st });
        const img = el.querySelector("img, video");
        if (img) gsap.from(img, { scale: 1.25, duration: 2, delay, scrollTrigger: st });
        return;
      }
      gsap.fromTo(el, { autoAlpha: 0, y: kind === "up" ? 60 : 0 }, { autoAlpha: 1, y: 0, delay, scrollTrigger: st });
    });
    document.querySelectorAll("[data-scrub-video]").forEach((sec) => {
      const v = sec.querySelector("video"); if (!v) return;
      Object.assign(v.style, { position: "sticky", top: "0", width: "100%", height: "100vh", objectFit: "cover" });
      v.pause();
      const go = () => ScrollTrigger.create({ trigger: sec, start: "top top", end: "bottom bottom", scrub: true,
        onUpdate: (self) => { if (v.duration) v.currentTime = self.progress * (v.duration - 0.05); } });
      v.readyState >= 1 ? go() : v.addEventListener("loadedmetadata", go, { once: true });
    });
    if (!reduce) document.querySelectorAll("[data-parallax]").forEach((el) => {
      const f = parseFloat(el.dataset.parallax) || 0.15;
      gsap.fromTo(el, { yPercent: -f * 50 }, { yPercent: f * 50, ease: "none",
        scrollTrigger: { trigger: el.parentElement || el, start: "top bottom", end: "bottom top", scrub: true } });
    });
  }
})();
