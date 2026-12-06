/* Predator Airlines: shared behaviour for every page.
   Page transitions, menu, nav state, scroll choreography, the cabin explorer, the night chart and both forms.
   Each feature runs only if its markup is on the page. Everything readable works without this file,
   and motion is skipped for reduced-motion users. */
(() => {
  const doc = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const ROUTES = JSON.parse(($("#routes-data") || {}).textContent || "{}");
  const gsap = window.gsap;
  const ST = window.ScrollTrigger;
  const motion = !reduced && gsap && ST;
  const root = new URL($(".brand").getAttribute("href"), location.href).href; // site root, for image paths
  let lenis = null;

  /* ---------- Page transitions: paper wipes over, the aircraft crosses, the next page is uncovered ---------- */
  if (!reduced) {
    document.addEventListener("click", (e) => {
      const a = e.target.closest("a[href]");
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if ((a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
      e.preventDefault();
      try { sessionStorage.setItem("pa-pt", "1"); } catch (err) { /* private mode: no arrival half, still navigates */ }
      doc.classList.add("pt-leave");
      setTimeout(() => location.assign(url.href), 620);
    });
  }
  // Back/forward from the bfcache restores the page mid-wipe; clear it.
  addEventListener("pageshow", (e) => { if (e.persisted) doc.classList.remove("pt-leave", "pt-arrive"); });
  if (doc.classList.contains("pt-arrive")) setTimeout(() => doc.classList.remove("pt-arrive"), 1300);

  /* ---------- Menu ---------- */
  const menuBtn = $(".menu-btn");
  const menu = $("#menu");
  const setMenu = (open) => {
    menuBtn.setAttribute("aria-expanded", String(open));
    menu.hidden = !open;
    document.body.style.overflow = open ? "hidden" : "";
    doc.classList.toggle("menu-open", open);
    if (lenis) open ? lenis.stop() : lenis.start();
    if (open) $("a", menu).focus();
  };
  menuBtn.addEventListener("click", () => setMenu(menuBtn.getAttribute("aria-expanded") !== "true"));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !menu.hidden) { setMenu(false); menuBtn.focus(); }
  });

  /* ---------- Nav turns solid once the page head is gone ---------- */
  const nav = $(".nav");
  const heroFoot = $(".hero-foot");
  if (heroFoot) {
    new IntersectionObserver(([en]) => nav.classList.toggle("solid", !en.isIntersecting), { rootMargin: "-80px 0px 0px" }).observe(heroFoot);
  } else {
    const onScroll = () => nav.classList.toggle("solid", scrollY > 40);
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
  }

  /* ---------- Home: the name spans the column exactly ---------- */
  const title = $(".hero-title");
  if (title) {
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
  }
  const mani = $("[data-words]");
  if (mani) mani.innerHTML = mani.textContent.trim().split(/\s+/).map((w) => `<span class="w">${w}</span>`).join(" ");

  /* ---------- Stars behind the arriving aircraft (drawn once per size, seeded so they never jump) ---------- */
  const stars = $(".stars");
  if (stars) {
    const draw = () => {
      const r = stars.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio || 1, 2);
      stars.width = Math.round(r.width * dpr);
      stars.height = Math.round(r.height * dpr);
      const ctx = stars.getContext("2d");
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const n = Math.round((r.width * r.height) / 4200);
      for (let i = 0; i < n; i++) {
        const x = rnd() * stars.width;
        const y = rnd() * stars.height;
        const rad = (rnd() ** 3 * 1.3 + 0.35) * dpr;
        ctx.fillStyle = `rgba(235, 231, 223, ${(0.2 + rnd() * 0.7).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, 7);
        ctx.fill();
      }
    };
    draw();
    let starTimer;
    let starW = innerWidth;
    // Only redraw for a real width change, not the phone address bar sliding in and out.
    addEventListener("resize", () => { if (innerWidth === starW) return; starW = innerWidth; clearTimeout(starTimer); starTimer = setTimeout(draw, 200); });
  }

  const setText = (b, str) => (window.btnKit ? window.btnKit.text(b, str) : (b.textContent = str));

  /* ---------- Smooth scroll and choreography ---------- */
  if (!motion) {
    doc.classList.add("no-anim");
  } else {
    gsap.registerPlugin(ST);
    // Phones: the address bar showing and hiding resizes the viewport; don't re-measure every pinned scene for it.
    ST.config({ ignoreMobileResize: true });
    if (window.Lenis) {
      // syncTouch runs finger scrolling through the same smoothing as the wheel, so pinned scenes and scrubbed
      // animations move in step with the finger instead of trailing native momentum scroll.
      lenis = new window.Lenis({ duration: 1.15, smoothWheel: true, syncTouch: true, syncTouchLerp: 0.09, touchInertiaMultiplier: 28, allowNestedScroll: true });
      window.__lenis = lenis; // lets the headless QA script jump straight to a scroll position
      lenis.on("scroll", ST.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    }
    const late = doc.classList.contains("pt-arrive") ? 0.5 : 0.1;

    // Inner page titles: each line rises in.
    $$("[data-split]").forEach((el) => {
      [...el.childNodes].forEach((n) => {
        if (n.nodeType === 3 && n.textContent.trim()) {
          const s = document.createElement("span");
          s.className = "ln";
          s.style.display = "block";
          s.textContent = n.textContent;
          n.replaceWith(s);
        }
      });
      gsap.from(el.children, { yPercent: 60, opacity: 0, duration: 1.2, stagger: 0.12, ease: "power4.out", delay: late });
    });
    $$(".ph-copy .lede, .ph-copy .eyebrow, .ac-copy-hero > *").forEach((el, i) => {
      gsap.from(el, { y: 24, opacity: 0, duration: 1, ease: "power3.out", delay: late + 0.3 + i * 0.05 });
    });
    $$("[data-reveal]").forEach((el) => {
      gsap.from(el, { y: 48, opacity: 0, duration: 1.1, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 86%" } });
    });
    $$("[data-parallax]").forEach((el) => {
      gsap.to(el, { yPercent: 12, ease: "none", scrollTrigger: { trigger: el.closest("section"), start: "top top", end: "bottom top", scrub: true } });
    });
    $$("[data-float]").forEach((el) => {
      gsap.to(el, { y: -16, rotation: 1.2, duration: 3.6, ease: "sine.inOut", yoyo: true, repeat: -1 });
      gsap.to(el, { yPercent: -12, ease: "none", scrollTrigger: { trigger: el.closest("section"), start: "top top", end: "bottom top", scrub: true } });
    });

    // Home hero: the moon drifts closer, the name lifts away.
    if (title) {
      gsap.to(".hero-img", { scale: 1.14, yPercent: 6, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
      gsap.to(".hero-title", { yPercent: -35, opacity: 0.2, ease: "none", scrollTrigger: { trigger: ".hero", start: "40% top", end: "bottom top", scrub: true } });
    }
    if (mani) gsap.to(".manifesto-text .w", { opacity: 1, stagger: 0.08, ease: "none", scrollTrigger: { trigger: ".manifesto", start: "top 70%", end: "bottom 60%", scrub: 0.4 } });

    // Scenes one and two: the aircraft flies in from above, then climbs out of frame as the cabin opens out of a window.
    const stage = $(".flight-stage");
    if (stage) {
      const plane = $(".flight-plane", stage);
      const reveal = $(".cabin-reveal", stage);
      gsap.matchMedia().add({ wide: "(min-width: 900px)", narrow: "(max-width: 899px)" }, (ctx) => {
        const { wide } = ctx.conditions;
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger: stage, start: "top top", end: () => "+=" + innerHeight * (wide ? 3.2 : 2.6), pin: true, scrub: 0.8, anticipatePin: 1, invalidateOnRefresh: true },
        });
        tl.fromTo(plane, { xPercent: wide ? 48 : 30, yPercent: -112, scale: 0.3, rotation: -32, rotationX: 55 },
          { xPercent: 0, yPercent: 0, scale: 1, rotation: -4, rotationX: 0, duration: 4.5, ease: "power2.out" }, 0)
          .fromTo(".flight-word span", { xPercent: (i) => (i ? 26 : -26) }, { xPercent: (i) => (i ? -8 : 8), duration: 9 }, 0)
          .fromTo(".stars", { yPercent: -4 }, { yPercent: 6, duration: 9 }, 0)
          .from(".flight-copy", { opacity: 0, y: 40, duration: 1.6 }, 2.6)
          .from(".flight-facts li", { opacity: 0, y: 20, stagger: 0.3, duration: 1 }, 3.2)
          .to(".flight-copy", { opacity: 0, y: -40, duration: 1.2 }, 6)
          .to(plane, { yPercent: -110, scale: 2.7, rotation: 3, opacity: 0, duration: 2.6, ease: "power2.in" }, 6)
          .fromTo(reveal, { "--iy": "50%", "--ix": "50%", "--ir": wide ? "160px" : "120px" },
            { "--iy": wide ? "37%" : "40%", "--ix": wide ? "46%" : "38%", duration: 0.8 }, 6.2)
          .to(reveal, { "--iy": "0%", "--ix": "0%", "--ir": "0px", duration: 2.4, ease: "power2.inOut" }, 7)
          .fromTo(".cabin-reveal img", { scale: 1.3 }, { scale: 1, duration: 2.8 }, 6.6)
          .from(".reveal-copy", { opacity: 0, y: 40, duration: 1.2 }, 8.4)
          .to({}, { duration: 0.8 });
      });
    }

    // One night: a horizontal flight path on wide screens.
    if ($(".night-pin")) {
      gsap.matchMedia().add("(min-width: 900px)", () => {
        doc.classList.add("js-pin");
        const pin = $(".night-pin");
        const moving = [$(".night-head"), $(".night-track")];
        const dist = () => pin.scrollWidth - innerWidth;
        const tween = gsap.to(moving, {
          x: () => -dist(),
          ease: "none",
          scrollTrigger: {
            trigger: ".night", pin: pin, start: "top top", end: () => "+=" + dist(), scrub: 0.6, invalidateOnRefresh: true,
            onUpdate: (self) => pin.style.setProperty("--p", self.progress.toFixed(4)),
          },
        });
        $$(".stop img").forEach((img) => {
          gsap.fromTo(img, { scale: 1.18 }, { scale: 1, ease: "none", scrollTrigger: { trigger: img, containerAnimation: tween, start: "left right", end: "right left", scrub: true } });
        });
        return () => doc.classList.remove("js-pin");
      });
    }

    $$(".ft-plate img").forEach((img) => gsap.fromTo(img, { scale: 1.22 }, { scale: 1, ease: "none", scrollTrigger: { trigger: img.parentNode, start: "top bottom", end: "bottom 40%", scrub: true } }));
    $$(".cta-img").forEach((img) => gsap.fromTo(img, { scale: 1.16 }, { scale: 1, ease: "none", scrollTrigger: { trigger: img.closest("section"), start: "top bottom", end: "top top", scrub: true } }));
    if ($(".rt-list")) gsap.from(".rt-list li", { y: 28, opacity: 0, duration: 0.9, stagger: 0.07, ease: "power3.out", scrollTrigger: { trigger: ".rt-list", start: "top 80%" } });
    if ($(".cmp")) gsap.from(".cmp i", { scaleX: 0, duration: 1.4, stagger: 0.15, ease: "power3.out", scrollTrigger: { trigger: ".cmp", start: "top 80%" } });
    if ($(".arc")) gsap.fromTo(".arc", { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.8, stagger: 0.15, ease: "power2.inOut", delay: late + 0.3 });

    addEventListener("load", () => ST.refresh());
    if (document.fonts) document.fonts.ready.then(() => ST.refresh());
  }

  /* ---------- In-page links ---------- */
  const goTo = (target, then) => {
    if (lenis) lenis.scrollTo(target, { offset: 0, duration: 1.4, onComplete: then });
    else { target.scrollIntoView({ behavior: reduced ? "auto" : "smooth" }); if (then) setTimeout(then, reduced ? 0 : 700); }
  };
  $$('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
    const id = a.getAttribute("href");
    const target = id === "#" ? document.body : $(id);
    if (!target) return;
    e.preventDefault();
    if (!menu.hidden) setMenu(false);
    goTo(target);
    history.replaceState(null, "", id);
  }));

  /* ---------- Cabin explorer ---------- */
  const cab = $("[data-cabin]");
  if (cab) {
    const TYPES = {
      apex: {
        name: "Apex suite", img: "cabin-apex-800", alt: "A first-class suite with a wide seat, a cushion and a window beside it.",
        blurb: "The two suites at the very nose. A full-height door, a guest seat that turns the suite into a table for two, and nobody walking past you all night.",
        amen: ["Full-height door", "Guest seat for dinner", "Three windows", "Wardrobe"],
        specs: [["Bed", "208 cm flat"], ["Width", "76 cm"], ["Screen", "32 in"], ["Windows", "3"]],
      },
      window: {
        name: "Window suite", img: "cabin-window-800", alt: "A window suite with its seat, side console and cabin window.",
        blurb: "Your own aisle, a sliding door and two windows to yourself. The quietest choice for a solo night.",
        amen: ["Sliding door", "Direct aisle access", "Duvet, two pillows, mattress pad", "Two windows"],
        specs: [["Bed", "200 cm flat"], ["Width", "58 cm"], ["Screen", "24 in"], ["Windows", "2"]],
      },
      pair: {
        name: "Centre pair", img: "cabin-aisle-1000", alt: "A dim cabin of private suites, a small lamp on the console in the foreground.",
        blurb: "Two suites side by side with a divider that lowers. Travelling together, you can talk across it. Travelling alone, it stays up.",
        amen: ["Lowering divider", "Sliding door", "Direct aisle access", "Duvet, two pillows, mattress pad"],
        specs: [["Bed", "200 cm flat"], ["Width", "58 cm"], ["Screen", "24 in"], ["Windows", "None"]],
      },
    };
    const LETTERS = "AEFK";
    const seats = $$(".seat", cab);
    const live = $(".sp-live", cab);
    const status = $("#seat-status", cab);
    const viewBtn = $(".sp-view-btn", cab);
    const view = $(".seatview", cab);
    const img = (name) => `${root}assets/img/${name}.webp`;
    const pos = (s) => ({ r: +s.style.getPropertyValue("--r"), l: LETTERS.indexOf(s.dataset.seat.slice(-1)) });
    const where = (row, letter, kind) => {
      const side = letter === "A" || letter === "E" ? "left" : "right";
      if (kind === "apex") return `Front, ${side}`;
      if (kind === "window") return `${side[0].toUpperCase() + side.slice(1)} window`;
      return `Centre, ${side} of the pair`;
    };
    const outside = (row, letter, kind) => {
      if (kind === "pair") return { aisle: true, img: "cabin-aisle-tall-600", cap: "No window from the centre pair. You look across the aisle to the window line, with the lights down." };
      const flip = letter === "K";
      if (row >= 6 && row <= 8) return { flip, img: "view-engine-700", cap: `Row ${row} sits by the wing, so the engine is part of the view. Photographed over Jeddah; your route will look different.` };
      return { flip, img: row <= 5 ? "view-city-700" : "view-coast-700", cap: "City lights from an airliner window, photographed over Luzon. Your route will look different." };
    };
    let current = seats.find((s) => s.getAttribute("aria-pressed") === "true") || seats[0];

    const renderView = () => {
      const { r, l } = pos(current);
      const v = outside(r, LETTERS[l], current.dataset.kind);
      view.classList.toggle("aisle", !!v.aisle);
      $(".sv-frame", view).style.transform = v.flip ? "scaleX(-1)" : "";
      $(".sv-img", view).src = img(v.img);
      $(".sv-cap", view).textContent = v.cap;
    };
    const render = () => {
      const t = TYPES[current.dataset.kind];
      const { r, l } = pos(current);
      const id = current.dataset.seat;
      const pic = $(".sp-img", live);
      pic.src = img(t.img);
      pic.alt = t.alt;
      $(".sp-kicker", live).textContent = `Suite ${id} · Row ${r} · ${where(r, LETTERS[l], current.dataset.kind)}`;
      $(".sp-name", live).textContent = t.name;
      $(".sp-blurb", live).textContent = t.blurb;
      $(".sp-amen", live).innerHTML = t.amen.map((a) => `<li>${a}</li>`).join("");
      $(".sp-specs", live).innerHTML = t.specs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
      status.textContent = `Suite ${id} selected: ${t.name}, row ${r}, ${where(r, LETTERS[l], current.dataset.kind).toLowerCase()}.`;
      setText(viewBtn, current.dataset.kind === "pair" ? (view.hidden ? "See the view from here" : "Hide the view") : (view.hidden ? "Look out of the window" : "Close the window"));
      if (!view.hidden) renderView();
      if (!reduced) { live.classList.remove("swap"); void live.offsetWidth; live.classList.add("swap"); }
    };
    const select = (btn, focus) => {
      current = btn;
      seats.forEach((s) => {
        const on = s === btn;
        s.setAttribute("aria-pressed", String(on));
        s.tabIndex = on ? 0 : -1;
      });
      if (focus) btn.focus();
      render();
    };
    seats.forEach((s) => s.addEventListener("click", () => select(s, false)));
    cab.addEventListener("keydown", (e) => {
      const cur = e.target.closest(".seat");
      if (!cur) return;
      const p = pos(cur);
      const vertical = matchMedia("(max-width: 699px)").matches;
      const map = vertical
        ? { ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowRight: [0, 1], ArrowLeft: [0, -1] }
        : { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
      let next = null;
      if (e.key === "Home") next = seats[0];
      else if (e.key === "End") next = seats[seats.length - 1];
      else if (map[e.key]) {
        const [dr, dl] = map[e.key];
        if (dr) {
          const row = seats.filter((s) => pos(s).r === p.r + dr);
          if (row.length) next = row.reduce((a, b) => (Math.abs(pos(a).l - p.l) <= Math.abs(pos(b).l - p.l) ? a : b));
        } else {
          next = seats.filter((s) => pos(s).r === p.r && Math.sign(pos(s).l - p.l) === dl)
            .sort((a, b) => Math.abs(pos(a).l - p.l) - Math.abs(pos(b).l - p.l))[0] || null;
        }
      } else return;
      e.preventDefault();
      if (next) select(next, true);
    });
    viewBtn.addEventListener("click", () => {
      const open = view.hidden;
      view.hidden = !open;
      viewBtn.setAttribute("aria-expanded", String(open));
      render();
    });
    render();
  }

  /* ---------- Night chart: hovering, focusing or arriving at a route lights its line ---------- */
  const chartEl = $(".chart");
  if (chartEl) {
    const arcs = $$(".arc", chartEl);
    const cards = $$(".dest");
    const light = (id) => {
      chartEl.classList.toggle("has-on", !!id);
      arcs.forEach((a) => a.classList.toggle("on", a.dataset.route === id));
      cards.forEach((c) => c.classList.toggle("on", c.dataset.route === id));
    };
    cards.forEach((c) => {
      c.addEventListener("mouseenter", () => light(c.dataset.route));
      c.addEventListener("mouseleave", () => light(null));
      c.addEventListener("focusin", () => light(c.dataset.route));
      c.addEventListener("focusout", () => light(null));
    });
    const fromHash = () => {
      const c = location.hash && $(location.hash.toLowerCase());
      if (c && c.dataset.route) light(c.dataset.route);
    };
    fromHash();
    addEventListener("hashchange", fromHash);
  }

  /* ---------- Shared form helpers ---------- */
  const flag = (input, errId, bad) => {
    input.setAttribute("aria-invalid", String(bad));
    $("#" + errId).hidden = !bad;
    return bad;
  };
  const clearOnInput = (els) => els.forEach((el) => el.addEventListener("input", () => {
    if (el.getAttribute("aria-invalid") === "true") { el.setAttribute("aria-invalid", "false"); $("#" + el.getAttribute("aria-describedby")).hidden = true; }
  }));
  const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
  const pad = (n) => String(n).padStart(2, "0");
  const today = new Date();
  const isoDay = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  const isoMonth = isoDay.slice(0, 7);

  /* ---------- Booking ---------- */
  const form = $("#booker");
  if (form) {
    const route = $("#f-route");
    const date = $("#f-date");
    const guests = $("#f-guests");
    const name = $("#f-name");
    const email = $("#f-email");
    const steps = $$(".step", form);
    date.min = isoDay;
    const pre = new URLSearchParams(location.search).get("route");
    if (pre && ROUTES[pre]) route.value = pre;

    const show = (n) => {
      steps.forEach((s) => (s.hidden = s.dataset.step !== String(n)));
      const first = n === 1 ? route : n === 2 ? name : steps[2];
      first.focus({ preventScroll: true });
    };
    const niceDate = (v) => new Date(v + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
    const suites = (n) => `${n} suite${n === "1" ? "" : "s"}`;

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
        $("#t-meta").textContent = `Departs ${r.dep}, arrives ${r.arr} (+${r.plus}), local times · ${r.dur} · ${suites(guests.value)}`;
        show(2);
      } else if (step === "2") {
        const badName = flag(name, "e-name", name.value.trim().length < 2);
        const badEmail = flag(email, "e-email", !emailOk(email.value));
        if (badName) return name.focus();
        if (badEmail) return email.focus();
        const r = ROUTES[route.value];
        $("#done-text").textContent = `${name.value.trim().split(" ")[0]}, your request for ${suites(guests.value)} on ${r.code}, ${niceDate(date.value)}, is ready.`;
        show(3);
      }
    });
    clearOnInput([route, date, name, email]);
    $("[data-back]", form).addEventListener("click", () => show(1));
    $("[data-restart]", form).addEventListener("click", () => { form.reset(); show(1); });
  }

  /* ---------- Charter quote ---------- */
  const cf = $("#charter-form");
  if (cf) {
    const f = { name: $("#c-name"), email: $("#c-email"), from: $("#c-from"), to: $("#c-to"), month: $("#c-month"), size: $("#c-size") };
    const fields = $(".cf-fields", cf);
    const done = $(".cf-done", cf);
    f.month.min = isoMonth;
    cf.addEventListener("submit", (e) => {
      e.preventDefault();
      const n = Number(f.size.value);
      const bad = [
        flag(f.name, "ce-name", f.name.value.trim().length < 2) && f.name,
        flag(f.email, "ce-email", !emailOk(f.email.value)) && f.email,
        flag(f.from, "ce-from", f.from.value.trim().length < 2) && f.from,
        flag(f.to, "ce-to", f.to.value.trim().length < 2) && f.to,
        flag(f.month, "ce-month", !f.month.value || f.month.value < isoMonth) && f.month,
        flag(f.size, "ce-size", !Number.isInteger(n) || n < 1 || n > 46) && f.size,
      ].find(Boolean);
      if (bad) return bad.focus();
      const month = new Date(f.month.value + "-15T12:00:00").toLocaleDateString("en-GB", { month: "long", year: "numeric" });
      $("#cf-done-text").textContent = `${f.name.value.trim().split(" ")[0]}, your quote request for ${n} guest${n === 1 ? "" : "s"} from ${f.from.value.trim()} to ${f.to.value.trim()} in ${month} is ready.`;
      fields.hidden = true;
      done.hidden = false;
      done.focus();
    });
    clearOnInput(Object.values(f));
    $("[data-cf-restart]", cf).addEventListener("click", () => { cf.reset(); done.hidden = true; fields.hidden = false; f.name.focus(); });
  }
})();
