(() => {
  "use strict";

  const CURRENCY_KEY = "volta_currency";
  const HERO_COIN_KEY = "volta_hero_coin";
  const CALC_COIN_KEY = "volta_calc_coin";
  const CACHE_TTL = 60_000;
  const REFRESH_EVERY = 60_000;

  const buildApi = (currency) =>
    "https://api.coingecko.com/api/v3/coins/markets" +
    `?vs_currency=${currency}&order=market_cap_desc&per_page=20&page=1` +
    "&sparkline=true&price_change_percentage=24h";

  let currency = localStorage.getItem(CURRENCY_KEY) || "usd";
  let heroCoinId = localStorage.getItem(HERO_COIN_KEY) || "bitcoin";
  let calcCoinId = localStorage.getItem(CALC_COIN_KEY) || "bitcoin";
  let dataset = [];

  const money = (n) =>
    new Intl.NumberFormat("ru-RU", {
      style: "currency",
      currency: currency.toUpperCase(),
      minimumFractionDigits: n >= 1 ? 2 : 4,
      maximumFractionDigits: n >= 1 ? 2 : 6,
    }).format(n);

  const compact = (n) =>
    new Intl.NumberFormat("ru-RU", { notation: "compact", maximumFractionDigits: 1 }).format(n);

  const pct = (n) => (n == null ? "—" : `${n > 0 ? "+" : ""}${n.toFixed(2)}%`);

  async function getMarkets() {
    const cacheKey = `volta_markets_v1_${currency}`;
    let cached = null;
    try {
      cached = JSON.parse(localStorage.getItem(cacheKey) || "null");
    } catch {
      cached = null;
    }

    if (cached && Date.now() - cached.ts < CACHE_TTL) {
      return cached.data;
    }

    try {
      const res = await fetch(buildApi(currency));
      if (!res.ok) throw new Error("bad status " + res.status);
      const data = await res.json();
      localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data }));
      return data;
    } catch (err) {
      if (cached) return cached.data;
      throw err;
    }
  }

  function sparklineDataset(prices, up) {
    return {
      labels: prices.map((_, i) => i),
      datasets: [
        {
          data: prices,
          borderColor: up ? "#2fd679" : "#ff5566",
          borderWidth: 2,
          pointRadius: 0,
          tension: 0.35,
          fill: true,
          backgroundColor: (ctx) => {
            const { chart } = ctx;
            const { ctx: c, chartArea } = chart;
            if (!chartArea) return "transparent";
            const g = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
            if (up) {
              g.addColorStop(0, "rgba(47,214,121,0.35)");
              g.addColorStop(1, "rgba(47,214,121,0)");
            } else {
              g.addColorStop(0, "rgba(255,85,102,0.35)");
              g.addColorStop(1, "rgba(255,85,102,0)");
            }
            return g;
          },
        },
      ],
    };
  }

  const sparkOpts = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    plugins: { legend: { display: false }, tooltip: { enabled: false } },
    scales: {
      x: { display: false },
      y: { display: false },
    },
    elements: { point: { radius: 0 } },
  };

  function renderHero(coin) {
    if (!coin) return;
    const up = coin.price_change_percentage_24h >= 0;
    document.getElementById("heroCoinImg").src = coin.image;
    document.getElementById("heroCoinImg").alt = coin.name;
    document.getElementById("heroCoinName").textContent = coin.name;
    document.getElementById("heroCoinSymbol").textContent = coin.symbol.toUpperCase() + "/" + currency.toUpperCase();
    document.getElementById("heroCoinPrice").textContent = money(coin.current_price);
    const chEl = document.getElementById("heroCoinChange");
    chEl.textContent = pct(coin.price_change_percentage_24h);
    chEl.classList.toggle("up", up);
    chEl.classList.toggle("down", !up);

    const ctx = document.getElementById("heroChart");
    if (ctx && window.Chart && coin.sparkline_in_7d?.price?.length) {
      if (ctx._chart) ctx._chart.destroy();
      ctx._chart = new Chart(ctx, {
        type: "line",
        data: sparklineDataset(coin.sparkline_in_7d.price, up),
        options: sparkOpts,
      });
    }
  }

  function renderHeroMiniList(coins) {
    const list = document.getElementById("heroMiniList");
    if (!list) return;
    list.innerHTML = coins
      .map((c) => {
        const up = c.price_change_percentage_24h >= 0;
        return `<div class="ticker-row-mini">
          <div class="coin"><img src="${c.image}" alt="" width="18" height="18">${c.symbol.toUpperCase()}</div>
          <div class="fig">
            <span>${money(c.current_price)}</span>
            <span class="ticker-change ${up ? "up" : "down"}">${pct(c.price_change_percentage_24h)}</span>
          </div>
        </div>`;
      })
      .join("");
  }

  function renderMarquee(coins) {
    const track = document.getElementById("assetsMarquee");
    if (!track) return;
    const itemHtml = (c) => {
      const up = c.price_change_percentage_24h >= 0;
      return `<div class="marquee-item">
        <img src="${c.image}" alt="">
        <span>${c.symbol.toUpperCase()}</span>
        <span class="mono">${money(c.current_price)}</span>
        <span class="chg ${up ? "up" : "down"}" style="color:${up ? "var(--up)" : "var(--down)"}">${pct(c.price_change_percentage_24h)}</span>
      </div>`;
    };
    const html = coins.map(itemHtml).join("");
    track.innerHTML = html + html;
  }

  function renderTable(coins) {
    const tbody = document.getElementById("marketTableBody");
    if (!tbody) return;

    if (!coins.length) {
      tbody.innerHTML = `<tr><td colspan="6">Не удалось получить котировки. Попробуйте обновить страницу.</td></tr>`;
      return;
    }

    tbody.innerHTML = coins
      .map(
        (c) => `<tr>
        <td class="mono">${c.market_cap_rank ?? "—"}</td>
        <td>
          <div class="coin-cell">
            <img src="${c.image}" alt="" width="30" height="30">
            <div>
              <div class="name">${c.name}</div>
              <div class="sym">${c.symbol}</div>
            </div>
          </div>
        </td>
        <td class="num price-cell">${money(c.current_price)}</td>
        <td class="num">
          <span class="change-pill ${c.price_change_percentage_24h >= 0 ? "up" : "down"}">${pct(c.price_change_percentage_24h ?? 0)}</span>
        </td>
        <td class="spark-cell"><canvas data-spark="${c.id}"></canvas></td>
        <td class="num mono">${compact(c.market_cap)}</td>
      </tr>`
      )
      .join("");

    coins.forEach((c) => {
      const canvas = tbody.querySelector(`canvas[data-spark="${c.id}"]`);
      if (canvas && window.Chart && c.sparkline_in_7d?.price?.length) {
        new Chart(canvas, {
          type: "line",
          data: sparklineDataset(c.sparkline_in_7d.price, c.price_change_percentage_24h >= 0),
          options: sparkOpts,
        });
      }
    });
  }

  function applyFilter(filter) {
    let rows = dataset;
    if (filter === "gainers") {
      rows = dataset.filter((c) => c.price_change_percentage_24h > 0).sort((a, b) => b.price_change_percentage_24h - a.price_change_percentage_24h);
    } else if (filter === "losers") {
      rows = dataset.filter((c) => c.price_change_percentage_24h < 0).sort((a, b) => a.price_change_percentage_24h - b.price_change_percentage_24h);
    }
    renderTable(rows.slice(0, 10));
  }

  function initTabs() {
    const tabs = document.getElementById("marketTabs");
    if (!tabs) return;
    tabs.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      tabs.querySelectorAll("button").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      applyFilter(btn.dataset.filter);
    });
  }

  // ---- Currency dropdowns (hero card + converter, kept in sync) ----
  function initCurrencyDropdowns() {
    const dds = [document.getElementById("currencyDropdown"), document.getElementById("calcCurrencyDropdown")].filter(Boolean);
    dds.forEach((dd) => {
      Dropdown.select(dd, currency);
      dd.addEventListener("dd:change", (e) => {
        currency = e.detail.value;
        localStorage.setItem(CURRENCY_KEY, currency);
        dds.forEach((other) => other !== dd && Dropdown.select(other, currency));
        refresh();
      });
    });
  }

  // ---- Hero coin picker ----
  function coinMenuHtml() {
    return dataset
      .map((c) => `<li role="option" data-value="${c.id}"><img src="${c.image}" alt="">${c.symbol.toUpperCase()}</li>`)
      .join("");
  }

  function initHeroCoinDropdown() {
    const dd = document.getElementById("heroCoinDropdown");
    if (!dd) return;
    dd.addEventListener("dd:change", (e) => {
      heroCoinId = e.detail.value;
      localStorage.setItem(HERO_COIN_KEY, heroCoinId);
      renderHero(dataset.find((c) => c.id === heroCoinId));
    });
  }

  function refreshHeroCoinDropdown() {
    const dd = document.getElementById("heroCoinDropdown");
    if (!dd || !dataset.length) return;
    Dropdown.setItems(dd, coinMenuHtml());
    const validId = dataset.some((c) => c.id === heroCoinId) ? heroCoinId : dataset[0].id;
    heroCoinId = validId;
    Dropdown.select(dd, validId);
  }

  // ---- Converter ----
  const calcCryptoInput = document.getElementById("calcCryptoAmount");
  const calcFiatInput = document.getElementById("calcFiatAmount");

  function getCoinPrice(coinId) {
    return dataset.find((c) => c.id === coinId)?.current_price ?? null;
  }

  function recalcFromCrypto() {
    if (!calcCryptoInput || !calcFiatInput) return;
    const price = getCoinPrice(calcCoinId);
    if (price == null) return;
    const amount = parseFloat(calcCryptoInput.value) || 0;
    calcFiatInput.value = (amount * price).toFixed(2);
  }

  function recalcFromFiat() {
    if (!calcCryptoInput || !calcFiatInput) return;
    const price = getCoinPrice(calcCoinId);
    if (!price) return;
    const amount = parseFloat(calcFiatInput.value) || 0;
    calcCryptoInput.value = (amount / price).toFixed(8).replace(/\.?0+$/, "");
  }

  function refreshCalcCoinDropdown() {
    const dd = document.getElementById("calcCoinDropdown");
    if (!dd || !dataset.length) return;
    Dropdown.setItems(dd, coinMenuHtml());
    const validId = dataset.some((c) => c.id === calcCoinId) ? calcCoinId : dataset[0].id;
    calcCoinId = validId;
    Dropdown.select(dd, validId);
  }

  function initCalculator() {
    if (!calcCryptoInput || !calcFiatInput) return;
    calcCryptoInput.addEventListener("input", recalcFromCrypto);
    calcFiatInput.addEventListener("input", recalcFromFiat);

    const dd = document.getElementById("calcCoinDropdown");
    dd?.addEventListener("dd:change", (e) => {
      calcCoinId = e.detail.value;
      localStorage.setItem(CALC_COIN_KEY, calcCoinId);
      recalcFromCrypto();
    });
  }

  async function refresh() {
    try {
      dataset = await getMarkets();
      refreshHeroCoinDropdown();
      renderHero(dataset.find((c) => c.id === heroCoinId));
      renderHeroMiniList(dataset.filter((c) => c.id !== heroCoinId).slice(0, 3));
      renderMarquee(dataset.slice(0, 10));
      applyFilter(document.querySelector("#marketTabs button.is-active")?.dataset.filter || "all");
      refreshCalcCoinDropdown();
      recalcFromCrypto();
    } catch (err) {
      console.error("Volta: failed to load market data", err);
      renderTable([]);
    }
  }

  initTabs();
  initCurrencyDropdowns();
  initHeroCoinDropdown();
  initCalculator();
  refresh();
  setInterval(refresh, REFRESH_EVERY);
})();
