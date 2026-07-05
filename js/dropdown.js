/*
 * Minimal custom dropdown ("dd") replacing native <select>.
 * Native selects can't be styled: the OS-rendered option popup ignores our
 * dark theme and text can end up unreadable (white-on-white). This gives us
 * full control while staying tiny and dependency-free.
 *
 * Markup contract:
 *   <div class="dd" data-value="usd">
 *     <button type="button" class="dd-trigger">
 *       <span class="dd-value">...</span>
 *       <svg class="icon dd-caret"><use href="#icon-caret-down"></use></svg>
 *     </button>
 *     <ul class="dd-menu">
 *       <li role="option" data-value="usd" aria-selected="true">...</li>
 *       ...
 *     </ul>
 *   </div>
 *
 * Selecting an item fires a "dd:change" CustomEvent (bubbles) on the .dd
 * element with { value } in detail.
 */
(() => {
  "use strict";

  const escapeValue = (v) => (window.CSS && CSS.escape ? CSS.escape(v) : String(v).replace(/["\\]/g, "\\$&"));

  function select(dd, value) {
    const li = dd.querySelector(`.dd-menu li[data-value="${escapeValue(value)}"]`);
    if (!li) return false;
    dd.dataset.value = value;
    const valueEl = dd.querySelector(".dd-value");
    if (valueEl) valueEl.innerHTML = li.innerHTML;
    dd.querySelectorAll(".dd-menu li").forEach((el) => el.setAttribute("aria-selected", String(el === li)));
    return true;
  }

  function setItems(dd, html) {
    const menu = dd.querySelector(".dd-menu");
    if (menu) menu.innerHTML = html;
  }

  function closeAll(except) {
    document.querySelectorAll(".dd.is-open").forEach((dd) => {
      if (dd !== except) dd.classList.remove("is-open");
    });
  }

  document.addEventListener("click", (e) => {
    const trigger = e.target.closest(".dd-trigger");
    if (trigger) {
      const dd = trigger.closest(".dd");
      const wasOpen = dd.classList.contains("is-open");
      closeAll();
      dd.classList.toggle("is-open", !wasOpen);
      return;
    }

    const item = e.target.closest(".dd-menu li");
    if (item) {
      const dd = item.closest(".dd");
      if (select(dd, item.dataset.value)) {
        dd.classList.remove("is-open");
        dd.dispatchEvent(new CustomEvent("dd:change", { detail: { value: item.dataset.value }, bubbles: true }));
      }
      return;
    }

    closeAll();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeAll();
  });

  window.Dropdown = { select, setItems };
})();
