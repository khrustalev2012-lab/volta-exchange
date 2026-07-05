(() => {
  "use strict";

  // Sticky nav background on scroll
  const nav = document.getElementById("nav");
  if (nav) {
    const onScroll = () => nav.classList.toggle("is-scrolled", window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  // Mobile menu toggle
  const navToggle = document.getElementById("navToggle");
  const mobileMenu = document.getElementById("mobileMenu");
  if (navToggle && mobileMenu) {
    navToggle.addEventListener("click", () => {
      const open = mobileMenu.classList.toggle("is-open");
      navToggle.classList.toggle("is-open", open);
    });
    mobileMenu.querySelectorAll("a").forEach((a) =>
      a.addEventListener("click", () => {
        mobileMenu.classList.remove("is-open");
        navToggle.classList.remove("is-open");
      })
    );
  }

  // Reveal on scroll
  const revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && revealEls.length) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
    );
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  }

  // Chart-style crosshair cursor (trading-terminal nod). Gated on actual
  // pointerType at event time rather than a pointer:fine media query
  // pre-check, so it behaves correctly regardless of when the browser/
  // automation layer settles on pointer capabilities.
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    let crosshair = null;
    const HOT_SELECTOR = "a, button, .btn, .dd-trigger, input, .bento-card, .testimonial-card, .fee-card, .step-card";

    const ensureCrosshair = () => {
      if (crosshair) return;
      crosshair = document.createElement("div");
      crosshair.className = "crosshair";
      crosshair.innerHTML = '<div class="crosshair-v"></div><div class="crosshair-h"></div><div class="crosshair-dot"></div>';
      document.body.appendChild(crosshair);
    };

    window.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType !== "mouse") return;
        ensureCrosshair();
        crosshair.style.setProperty("--cx", e.clientX + "px");
        crosshair.style.setProperty("--cy", e.clientY + "px");
        crosshair.classList.add("is-active");
        crosshair.classList.toggle("is-hot", !!e.target.closest(HOT_SELECTOR));
      },
      { passive: true }
    );

    document.addEventListener("pointerleave", () => crosshair?.classList.remove("is-active"));
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) crosshair?.classList.remove("is-active");
    });
  }

  // Number count-up on scroll into view (hero/security/referral stat figures)
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const countEls = document.querySelectorAll(".count-up");
  const formatCount = (el, value) => {
    const decimals = parseInt(el.dataset.decimals || "0", 10);
    const format = el.dataset.format || "{n}";
    const n = (decimals ? value.toFixed(decimals) : Math.round(value).toString()).replace(".", ",");
    el.textContent = format.replace("{n}", n);
  };
  if (countEls.length) {
    if (reduceMotion || !("IntersectionObserver" in window)) {
      countEls.forEach((el) => formatCount(el, parseFloat(el.dataset.count)));
    } else {
      const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
      const countObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const el = entry.target;
            countObserver.unobserve(el);
            const target = parseFloat(el.dataset.count);
            const duration = 1100;
            const start = performance.now();
            const step = (now) => {
              const t = Math.min((now - start) / duration, 1);
              formatCount(el, target * easeOutCubic(t));
              if (t < 1) requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
          });
        },
        { threshold: 0.4 }
      );
      countEls.forEach((el) => countObserver.observe(el));
    }
  }

  // Magnetic hover pull on primary CTAs (mouse only, subtle)
  document.querySelectorAll(".btn-primary").forEach((btn) => {
    btn.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const rect = btn.getBoundingClientRect();
      const x = e.clientX - rect.left - rect.width / 2;
      const y = e.clientY - rect.top - rect.height / 2;
      btn.style.transform = `translate(${x * 0.12}px, ${y * 0.28}px)`;
    });
    btn.addEventListener("pointerleave", () => {
      btn.style.transform = "";
    });
  });

  // Hero entrance stagger (progressive enhancement via anime.js, if loaded)
  if (window.anime && !reduceMotion && document.querySelector(".hero-copy")) {
    anime.timeline({ easing: "easeOutCubic" })
      .add({ targets: ".hero-copy h1", opacity: [0, 1], translateY: [24, 0], duration: 700 })
      .add({ targets: ".hero-copy .lede", opacity: [0, 1], translateY: [18, 0], duration: 600 }, "-=450")
      .add({ targets: ".hero-copy .hero-actions", opacity: [0, 1], translateY: [16, 0], duration: 550 }, "-=400")
      .add({ targets: ".hero-copy .hero-stat", opacity: [0, 1], translateY: [14, 0], duration: 500, delay: anime.stagger(90) }, "-=350")
      .add({ targets: ".hero-visual", opacity: [0, 1], translateY: [24, 0], duration: 700 }, "-=600");
  }

  // FAQ accordion
  document.querySelectorAll(".faq-item").forEach((item) => {
    const btn = item.querySelector(".faq-q");
    const answer = item.querySelector(".faq-a");
    btn.addEventListener("click", () => {
      const isOpen = item.classList.contains("is-open");
      document.querySelectorAll(".faq-item.is-open").forEach((other) => {
        if (other !== item) {
          other.classList.remove("is-open");
          other.querySelector(".faq-a").style.maxHeight = null;
        }
      });
      item.classList.toggle("is-open", !isOpen);
      answer.style.maxHeight = !isOpen ? answer.scrollHeight + "px" : null;
    });
  });
})();
