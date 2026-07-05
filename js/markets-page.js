(() => {
  "use strict";

  const CURRENCY_KEY = "volta_currency";
  const CACHE_TTL = 60_000;
  const REFRESH_EVERY = 60_000;

  const buildApi = (currency) =>
    "https://api.coingecko.com/api/v3/coins/markets" +
    `?vs_currency=${currency}&order=market_cap_desc&per_page=100&page=1` +
    "&sparkline=true&price_change_percentage=24h";

  let currency = localStorage.getItem(CURRENCY_KEY) || "usd";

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

  const sparkOpts = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    plugins: { legend: { display: false }, tooltip: { enabled: false } },
    scales: { x: { display: false }, y: { display: false } },
    elements: { point: { radius: 0 } },
  };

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
            const color = up ? "47,214,121" : "255,85,102";
            g.addColorStop(0, `rgba(${color},0.35)`);
            g.addColorStop(1, `rgba(${color},0)`);
            return g;
          },
        },
      ],
    };
  }

  let dataset = [];
  let activeFilter = "all";
  let query = "";

  async function getMarkets() {
    const cacheKey = `volta_markets_full_v1_${currency}`;
    let cached = null;
    try {
      cached = JSON.parse(localStorage.getItem(cacheKey) || "null");
    } catch {
      cached = null;
    }
    if (cached && Date.now() - cached.ts < CACHE_TTL) return cached.data;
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

  function renderTable(coins) {
    const tbody = document.getElementById("marketTableBody");
    if (!tbody) return;

    if (!coins.length) {
      tbody.innerHTML = `<tr><td colspan="6">Ничего не найдено.</td></tr>`;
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

  function applyFilters() {
    let rows = dataset;

    if (activeFilter === "gainers") {
      rows = rows.filter((c) => c.price_change_percentage_24h > 0).sort((a, b) => b.price_change_percentage_24h - a.price_change_percentage_24h);
    } else if (activeFilter === "losers") {
      rows = rows.filter((c) => c.price_change_percentage_24h < 0).sort((a, b) => a.price_change_percentage_24h - b.price_change_percentage_24h);
    }

    if (query.trim()) {
      const q = query.trim().toLowerCase();
      rows = rows.filter((c) => c.name.toLowerCase().includes(q) || c.symbol.toLowerCase().includes(q));
    }

    renderTable(rows);
  }

  function initControls() {
    const tabs = document.getElementById("marketTabs");
    tabs?.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      tabs.querySelectorAll("button").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      activeFilter = btn.dataset.filter;
      applyFilters();
    });

    const search = document.getElementById("marketSearch");
    search?.addEventListener("input", (e) => {
      query = e.target.value;
      applyFilters();
    });

    const currencyDropdown = document.getElementById("currencyDropdown");
    if (currencyDropdown) {
      Dropdown.select(currencyDropdown, currency);
      currencyDropdown.addEventListener("dd:change", (e) => {
        currency = e.detail.value;
        localStorage.setItem(CURRENCY_KEY, currency);
        refresh();
      });
    }
  }

  async function refresh() {
    try {
      dataset = await getMarkets();
      applyFilters();
    } catch (err) {
      console.error("Volta: failed to load market data", err);
      renderTable([]);
    }
  }

  initControls();
  refresh();
  setInterval(refresh, REFRESH_EVERY);
})();
