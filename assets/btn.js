/* Button kit v1 (studio/kit). Enhances every .btn: colour fill that blooms from the pointer or finger,
   letters that roll over, an arrow that swaps out, a magnetic pull on fine pointers, a press on touch.
   Text content is unchanged (letters are wrapped in place), so accessible names and tests keep working.
   Needs no library; uses GSAP quickTo for the magnet when window.gsap exists. Skips all motion under reduced motion. */
(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const ARROW = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h11M9 3.5 13.5 8 9 12.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
  const split = (label) => {
    let i = 0;
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(part); return; }
            const w = document.createElement("span");
            w.className = "bw";
            [...part].forEach((ch) => {
              const c = document.createElement("span");
              c.className = "bc";
              c.style.setProperty("--i", i++);
              c.textContent = ch;
              w.append(c);
            });
            frag.append(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && !n.matches("svg, .btn-ico")) walk(n);
      });
    };
    walk(label);
  };
  const enhance = (b) => {
    if (b.dataset.kit) return;
    b.dataset.kit = "1";
    const label = document.createElement("span");
    label.className = "btn-label";
    while (b.firstChild) label.append(b.firstChild);
    if (!reduced) split(label);
    const fill = document.createElement("span");
    fill.className = "btn-fill";
    fill.setAttribute("aria-hidden", "true");
    b.append(fill, label);
    if (!b.hasAttribute("data-no-ico")) {
      const ico = document.createElement("span");
      ico.className = "btn-ico";
      ico.setAttribute("aria-hidden", "true");
      ico.innerHTML = `<i>${ARROW}</i><i>${ARROW}</i>`;
      b.append(ico);
    }
    const at = (e) => {
      const r = b.getBoundingClientRect();
      b.style.setProperty("--x", ((e.clientX - r.left) / r.width * 100).toFixed(1) + "%");
      b.style.setProperty("--y", ((e.clientY - r.top) / r.height * 100).toFixed(1) + "%");
    };
    b.addEventListener("pointerenter", at);
    b.addEventListener("pointerleave", (e) => { at(e); b.classList.remove("is-press"); });
    b.addEventListener("pointerdown", (e) => {
      at(e);
      if (e.pointerType !== "mouse") { b.classList.add("is-press"); setTimeout(() => b.classList.remove("is-press"), 650); }
    });
    if (fine && !reduced && window.gsap) {
      const mx = gsap.quickTo(b, "x", { duration: 0.6, ease: "power3.out" });
      const my = gsap.quickTo(b, "y", { duration: 0.6, ease: "power3.out" });
      const lx = gsap.quickTo(label, "x", { duration: 0.6, ease: "power3.out" });
      b.addEventListener("pointermove", (e) => {
        const r = b.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        mx(dx * 0.22); my(dy * 0.35); lx(dx * 0.08);
      });
      b.addEventListener("pointerleave", () => { mx(0); my(0); lx(0); });
    }
  };
  const all = () => document.querySelectorAll(".btn").forEach(enhance);
  all();
  // A glint crosses primary buttons once, the first time each scrolls into view.
  if (!reduced && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("is-seen"); io.unobserve(e.target); }
    }), { threshold: 0.9 });
    document.querySelectorAll(".btn[data-glint]").forEach((b) => io.observe(b));
  }
  // Change a button's words later without breaking the kit's structure.
  const text = (b, str) => {
    const label = b.querySelector(".btn-label");
    if (!label) { b.textContent = str; return; }
    label.textContent = str;
    if (!reduced) split(label);
  };
  window.btnKit = { enhance, all, text };
})();
