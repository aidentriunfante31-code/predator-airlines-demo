/* Predator Airlines: menu, nav state, scroll choreography and the booking flow.
   Everything readable works without this file; motion is skipped for reduced-motion users. */
(() => {
  const doc = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  const ROUTES = {
    PR1: { code: "PR 1", pair: "New York JFK → London LHR", dep: "21:30", dur: "6 h 55 m" },
    PR3: { code: "PR 3", pair: "Los Angeles LAX → Tokyo HND", dep: "23:40", dur: "11 h 50 m" },
    PR5: { code: "PR 5", pair: "Dubai DXB → Singapore SIN", dep: "22:10", dur: "7 h 20 m" },
    PR7: { code: "PR 7", pair: "San Francisco SFO → Sydney SYD", dep: "22:50", dur: "14 h 45 m" },
    PR9: { code: "PR 9", pair: "London LHR → Johannesburg JNB", dep: "21:15", dur: "11 h 05 m" },
    PR11: { code: "PR 11", pair: "Miami MIA → São Paulo GRU", dep: "22:40", dur: "8 h 20 m" },
  };

  /* ---------- Hero name spans the column exactly ---------- */
  const title = $(".hero-title");
  const fitTitle = () => {
    title.style.fontSize = "";
    const fs = parseFloat(getComputedStyle(title).fontSize);
    const letters = title.children;
    const used = letters[letters.length - 1].getBoundingClientRect().right - letters[0].getBoundingClientRect().left;
    title.style.fontSize = (fs * title.clientWidth / used) * 0.99 + "px";
  };
  fitTitle();
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(fitTitle);
  let fitTimer;
  addEventListener("resize", () => { clearTimeout(fitTimer); fitTimer = setTimeout(fitTitle, 120); });

  /* ---------- Menu ---------- */
  const menuBtn = $(".menu-btn");
  const menu = $("#menu");
  const setMenu = (open) => {
    menuBtn.setAttribute("aria-expanded", String(open));
    menu.hidden = !open;
    document.body.style.overflow = open ? "hidden" : "";
    if (lenis) open ? lenis.stop() : lenis.start();
    if (open) $("a", menu).focus();
  };
  menuBtn.addEventListener("click", () => setMenu(menuBtn.getAttribute("aria-expanded") !== "true"));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !menu.hidden) { setMenu(false); menuBtn.focus(); }
  });

  /* ---------- Nav turns solid once the hero is gone ---------- */
  const nav = $(".nav");
  new IntersectionObserver(([e]) => nav.classList.toggle("solid", !e.isIntersecting), { rootMargin: "-80px 0px 0px" })
    .observe($(".hero-foot"));

  /* ---------- Manifesto words ---------- */
  const mani = $("[data-words]");
  mani.innerHTML = mani.textContent.trim().split(/\s+/).map((w) => `<span class="w">${w}</span>`).join(" ");

  /* ---------- Smooth scroll + choreography ---------- */
  let lenis = null;
  const gsap = window.gsap;
  const ST = window.ScrollTrigger;

  if (reduced || !gsap || !ST) {
    doc.classList.add("no-anim");
  } else {
    gsap.registerPlugin(ST);
    if (window.Lenis) {
      lenis = new window.Lenis({ duration: 1.15, smoothWheel: true });
      window.__lenis = lenis; // lets the headless QA script jump straight to a scroll position
      lenis.on("scroll", ST.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    }

    // Hero: the moon drifts closer, the name lifts away.
    gsap.to(".hero-img", { scale: 1.14, yPercent: 6, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
    gsap.to(".hero-title", { yPercent: -35, opacity: 0.2, ease: "none", scrollTrigger: { trigger: ".hero", start: "40% top", end: "bottom top", scrub: true } });

    // Manifesto: words light up as you read.
    gsap.to(".manifesto-text .w", { opacity: 1, stagger: 0.08, ease: "none", scrollTrigger: { trigger: ".manifesto", start: "top 70%", end: "bottom 60%", scrub: 0.4 } });

    // One night: a horizontal flight path on wide screens.
    const mm = gsap.matchMedia();
    mm.add("(min-width: 900px)", () => {
      doc.classList.add("js-pin");
      const pin = $(".night-pin");
      const moving = [$(".night-head"), $(".night-track")];
      const dist = () => pin.scrollWidth - innerWidth;
      const tween = gsap.to(moving, {
        x: () => -dist(),
        ease: "none",
        scrollTrigger: {
          trigger: ".night",
          pin: pin,
          start: "top top",
          end: () => "+=" + dist(),
          scrub: 0.6,
          invalidateOnRefresh: true,
          onUpdate: (self) => pin.style.setProperty("--p", self.progress.toFixed(4)),
        },
      });
      $$(".stop img").forEach((img) => {
        gsap.fromTo(img, { scale: 1.18 }, { scale: 1, ease: "none", scrollTrigger: { trigger: img, containerAnimation: tween, start: "left right", end: "right left", scrub: true } });
      });
      return () => doc.classList.remove("js-pin");
    });

    // Suite: the photo opens out of a frame.
    gsap.fromTo(".suite-media img", { clipPath: "inset(14% 12% 14% 12%)", scale: 1.12 }, {
      clipPath: "inset(0% 0% 0% 0%)", scale: 1, ease: "none",
      scrollTrigger: { trigger: ".suite", start: "top 85%", end: "top top", scrub: true },
    });

    // Fleet: push in on the engine, numbers rise once.
    gsap.fromTo(".fleet-plate img", { scale: 1.22 }, { scale: 1, ease: "none", scrollTrigger: { trigger: ".fleet-plate", start: "top bottom", end: "bottom 40%", scrub: true } });
    gsap.from(".numbers > div", { y: 40, opacity: 0, duration: 1, stagger: 0.1, ease: "power3.out", scrollTrigger: { trigger: ".numbers", start: "top 85%" } });

    // Routes: rows draw in.
    gsap.from(".route-list li", { y: 28, opacity: 0, duration: 0.9, stagger: 0.07, ease: "power3.out", scrollTrigger: { trigger: ".route-list", start: "top 80%" } });

    // Book: the runway comes toward you.
    gsap.fromTo(".book-img", { scale: 1.16 }, { scale: 1, ease: "none", scrollTrigger: { trigger: ".book", start: "top bottom", end: "top top", scrub: true } });

    addEventListener("load", () => ST.refresh());
  }

  /* ---------- In-page links ---------- */
  const goTo = (target, then) => {
    if (lenis) lenis.scrollTo(target, { offset: 0, duration: 1.4, onComplete: then });
    else { target.scrollIntoView({ behavior: reduced ? "auto" : "smooth" }); if (then) setTimeout(then, reduced ? 0 : 700); }
  };
  $$('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
    const id = a.getAttribute("href");
    const target = id === "#top" ? document.body : $(id);
    if (!target) return;
    e.preventDefault();
    if (!menu.hidden) setMenu(false);
    goTo(target, () => { if (id === "#book") $("#f-route").focus({ preventScroll: true }); });
    history.replaceState(null, "", id === "#top" ? location.pathname : id);
  }));

  /* ---------- Booking ---------- */
  const form = $("#booker");
  const route = $("#f-route");
  const date = $("#f-date");
  const guests = $("#f-guests");
  const name = $("#f-name");
  const email = $("#f-email");
  const steps = $$(".step", form);

  const today = new Date();
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  date.min = iso(today);

  const show = (n) => {
    steps.forEach((s) => (s.hidden = s.dataset.step !== String(n)));
    const first = n === 1 ? route : n === 2 ? name : steps[2];
    first.focus({ preventScroll: true });
  };
  const flag = (input, errId, bad) => {
    input.setAttribute("aria-invalid", String(bad));
    $("#" + errId).hidden = !bad;
    return bad;
  };
  const niceDate = (v) => new Date(v + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const suites = (n) => `${n} suite${n === "1" ? "" : "s"}`;

  $$(".route").forEach((btn) => btn.addEventListener("click", () => {
    route.value = btn.dataset.route;
    flag(route, "e-route", false);
    show(1);
    goTo($("#book"), () => date.focus({ preventScroll: true }));
  }));

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const step = steps.find((s) => !s.hidden).dataset.step;
    if (step === "1") {
      const badRoute = flag(route, "e-route", !route.value);
      const badDate = flag(date, "e-date", !date.value || date.value < date.min);
      if (badRoute) return route.focus();
      if (badDate) return date.focus();
      const r = ROUTES[route.value];
      $("#t-code").textContent = `${r.code} · ${niceDate(date.value)}`;
      $("#t-pair").textContent = r.pair;
      $("#t-meta").textContent = `Departs ${r.dep} local · ${r.dur} · ${suites(guests.value)}`;
      show(2);
    } else if (step === "2") {
      const badName = flag(name, "e-name", name.value.trim().length < 2);
      const badEmail = flag(email, "e-email", !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim()));
      if (badName) return name.focus();
      if (badEmail) return email.focus();
      const r = ROUTES[route.value];
      $("#done-text").textContent = `${name.value.trim().split(" ")[0]}, your request for ${suites(guests.value)} on ${r.code}, ${niceDate(date.value)}, is ready.`;
      show(3);
    }
  });
  [route, date, name, email].forEach((el) => el.addEventListener("input", () => {
    if (el.getAttribute("aria-invalid") === "true") el.setAttribute("aria-invalid", "false"), ($("#" + el.getAttribute("aria-describedby")).hidden = true);
  }));
  $("[data-back]", form).addEventListener("click", () => show(1));
  $("[data-restart]", form).addEventListener("click", () => { form.reset(); show(1); });
})();
