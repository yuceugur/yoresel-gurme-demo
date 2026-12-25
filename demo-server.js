// Stands in for the shop's server in the static demo. Orders stay in this browser.
(() => {
  const base = document.currentScript.dataset.base;
  const KEY = "demo-orders";
  const real = window.fetch.bind(window);
  const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  const orders = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
  const digits = (v) => String(v).replace(/\D/g, "");
  const money = (n) => `₺${n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const amount = (v) => Number(String(v).replace(/[^\d,.]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")) || 0;
  const plain = (v) => v.toLocaleLowerCase("tr").replaceAll("ı", "i");
  let data;
  const shop = () => (data ??= real(`${base}/demo-data.json`).then((r) => r.json()));

  async function answer(path, params, body) {
    if (path === "/api/search") {
      const q = plain(params.get("q") || "");
      const { products, categories } = await shop();
      return reply({
        products: products.filter((p) => plain(`${p.name} ${p.category || ""} ${p.description}`).includes(q)).slice(0, 5),
        categories: categories.filter((c) => plain(c.name).includes(q)).slice(0, 3),
      });
    }
    if (path === "/api/comments") return body ? reply({}, 201) : reply([]);
    if (path === "/api/discounts/validate") return reply({ error: "Deneme sitesinde indirim kodu yok." }, 400);
    if (path === "/api/orders" && body) {
      const { shipping } = await shop();
      const goods = body.items.reduce((sum, i) => sum + amount(i.lineTotal), 0);
      const free = shipping.freeShippingThreshold > 0 && goods >= shipping.freeShippingThreshold;
      const shippingFee = free ? 0 : shipping.flatRate;
      const saved = orders();
      const order = {
        orderNumber: 1001 + saved.length, phone: digits(body.customerPhone), status: "pending", items: body.items,
        total: money(goods), shippingFee, payable: goods + shippingFee, createdAt: new Date().toISOString(),
      };
      localStorage.setItem(KEY, JSON.stringify([...saved, order]));
      return reply(order, 201);
    }
    if (path === "/api/orders/track") {
      const found = orders().find((o) => o.orderNumber === Number(params.get("orderNumber")) && o.phone === digits(params.get("phone")));
      return found ? reply(found) : reply({ error: "Sipariş bulunamadı. Lütfen bilgilerinizi kontrol edin." }, 404);
    }
    return reply({ error: "Deneme sitesinde kapalı." }, 404);
  }

  window.fetch = (input, init) => {
    const url = new URL(typeof input === "string" ? input : input.url ?? input, location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith("/api/")) return real(input, init);
    return answer(url.pathname, url.searchParams, init?.body ? JSON.parse(init.body) : null);
  };
})();
