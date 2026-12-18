"use strict";

/* ==========================================
   KANTINKITA - SELLER.JS
   Pengelolaan Pesanan Penjual
========================================== */

document.addEventListener("DOMContentLoaded", function () {
  const ORDER_KEY = "kantinkita_orders_v1";
  const LEGACY_ORDER_KEY = "kk_orders";
  const LAST_KEY = "kantinkita_last_order_v1";

  const newPanel = document.getElementById("o-baru");
  const processPanel = document.getElementById("o-proses");
  const readyPanel = document.getElementById("o-siap");

  const tabs = document.querySelectorAll('[data-action="seller-tab"]');

  const currentUser =
    typeof window.getCurrentUser === "function"
      ? window.getCurrentUser()
      : { name: "Pengguna Tamu", email: "" };

  function readJsonArray(key) {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function resolveBuyerName(order) {
    const savedName = String(
      order.customerName || order.name || order.buyerName || ""
    ).trim();

    if (savedName && savedName.toLowerCase() !== "mahasiswa") {
      return savedName;
    }

    const liveUser =
      typeof window.getCurrentUser === "function"
        ? window.getCurrentUser()
        : currentUser;

    if (liveUser && liveUser.name && liveUser.name !== "Pengguna Tamu") {
      return liveUser.name;
    }

    return liveUser?.email || savedName || "Pengguna Tamu";
  }

  function resolveBuyerEmail(order) {
    const savedEmail = String(order.customerEmail || order.email || "").trim();
    if (savedEmail) return savedEmail;

    const liveUser =
      typeof window.getCurrentUser === "function"
        ? window.getCurrentUser()
        : currentUser;

    return String(liveUser?.email || "").trim();
  }

  /* INTEGRASI SINKRONISASI KE STATUS PEMBELI */
  function updateGlobalStatus(stepIndex, stepName) {
    const orderData = {
      step: stepIndex, // 1: Diterima, 2: Konfirmasi, 3: Dimasak, 4: Siap, 5: Diambil
      statusText: stepName,
      updatedAt: Date.now()
    };
    localStorage.setItem("kantinkita_order_status", JSON.stringify(orderData));
    window.dispatchEvent(new Event("storage"));
  }

  /* TAB PESANAN */
  function switchTab(panelId) {
    const panels = [newPanel, processPanel, readyPanel];

    panels.forEach((panel) => {
      if (panel) {
        panel.classList.toggle("hid", panel.id !== panelId);
      }
    });

    tabs.forEach((tab) => {
      tab.classList.toggle("on", tab.dataset.panel === panelId);
    });
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", function () {
      switchTab(tab.dataset.panel);
    });
  });

  switchTab("o-baru");

  /* STATUS STAN & TERIMA PESANAN */
  const statusButtons = document.querySelectorAll('[data-action="stan-status"]');
  const orderToggle = document.getElementById("orders-toggle");

  const savedStanStatus = localStorage.getItem("kantinkita_stan_status") || "Buka";
  const savedAcceptOrders = localStorage.getItem("kantinkita_accept_orders");
  const isAccepting =
    savedAcceptOrders !== null
      ? savedAcceptOrders === "true"
      : savedStanStatus !== "Tutup";

  statusButtons.forEach((button) => {
    button.classList.remove("s-op", "s-bz", "s-cl");
    if (button.dataset.label === savedStanStatus) {
      button.classList.add(button.dataset.st);
    }

    button.addEventListener("click", function () {
      statusButtons.forEach((item) => {
        item.classList.remove("s-op", "s-bz", "s-cl");
      });

      const label = button.dataset.label;
      button.classList.add(button.dataset.st);
      localStorage.setItem("kantinkita_stan_status", label);

      if (label === "Tutup") {
        if (orderToggle) orderToggle.checked = false;
        localStorage.setItem("kantinkita_accept_orders", "false");
      } else {
        if (orderToggle) orderToggle.checked = true;
        localStorage.setItem("kantinkita_accept_orders", "true");
      }

      if (typeof Toast !== "undefined") {
        Toast.show("Status stan diubah ke: " + label);
      }
    });
  });

  if (orderToggle) {
    orderToggle.checked = isAccepting;

    orderToggle.addEventListener("change", function () {
      const active = orderToggle.checked;
      localStorage.setItem("kantinkita_accept_orders", String(active));

      const targetLabel = active ? "Buka" : "Tutup";
      localStorage.setItem("kantinkita_stan_status", targetLabel);

      statusButtons.forEach((item) => {
        item.classList.remove("s-op", "s-bz", "s-cl");
        if (item.dataset.label === targetLabel) {
          item.classList.add(item.dataset.st);
        }
      });

      if (typeof Toast !== "undefined") {
        Toast.show(
          active
            ? "Penerimaan pesanan diaktifkan."
            : "Penerimaan pesanan dinonaktifkan."
        );
      }
    });
  }

  /* ESTIMASI WAKTU MASAK */
  const waitDisplay = document.getElementById("wv");
  const savedWait = localStorage.getItem("kantinkita_wait_minutes") || "10";
  if (waitDisplay) waitDisplay.textContent = savedWait;

  document.querySelectorAll('[data-action="time-adjust"]').forEach((button) => {
    button.addEventListener("click", function () {
      if (!waitDisplay) return;

      const current = Number(waitDisplay.textContent) || 10;
      const delta = Number(button.dataset.delta) || 0;
      const next = Math.max(5, Math.min(60, current + delta));

      waitDisplay.textContent = String(next);
      localStorage.setItem("kantinkita_wait_minutes", String(next));
    });
  });

  /* UPDATE STATUS PESANAN DI STORAGE */
  function updateStoredOrder(id, status) {
    try {
      [ORDER_KEY, LEGACY_ORDER_KEY].forEach((key) => {
        const list = readJsonArray(key);
        const found = list.find((item) => (item.id || item.orderId) === id);
        if (found) {
          found.status = status;
          localStorage.setItem(key, JSON.stringify(list));
        }
      });

      const latest = JSON.parse(localStorage.getItem(LAST_KEY) || "null");
      if (latest && (latest.id === id || latest.orderId === id)) {
        latest.status = status;
        localStorage.setItem(LAST_KEY, JSON.stringify(latest));
      }
    } catch (error) {
      console.error("Gagal memperbarui pesanan:", error);
    }
  }

  function addReadyButton(card, id) {
    if (card.querySelector('[data-action="order-ready"]')) {
      return;
    }

    let footer = card.querySelector(".ocf");
    if (!footer) {
      footer = document.createElement("div");
      footer.className = "ocf";
      card.appendChild(footer);
    }

    footer.replaceChildren();

    const button = document.createElement("button");
    button.className = "btn bp2 bsm bfull";
    button.dataset.action = "order-ready";
    button.dataset.orderId = id;
    button.textContent = "✓ Tandai Siap";

    footer.appendChild(button);
  }

  function getCardId(card) {
    const attrId = card.dataset.orderId || card.dataset.savedOrder;
    if (attrId) return attrId;

    const heading = card.querySelector(".oct");
    const text = heading ? heading.textContent : "";
    const match = text.match(/#(A-\d+)/);
    return match ? match[1] : "";
  }

  /* MEMUAT PESANAN DARI CHECKOUT & LAST ORDER */
  function loadSavedOrders() {
    const mergedMap = new Map();
    const primary = readJsonArray(ORDER_KEY);
    const secondary = readJsonArray(LEGACY_ORDER_KEY);

    try {
      [...primary, ...secondary].forEach((order) => {
        if (!order) return;
        const id = order.id || order.orderId;
        if (!id) return;
        if (!mergedMap.has(id)) {
          mergedMap.set(id, { ...order, id });
        }
      });

      const lastOrder = JSON.parse(localStorage.getItem(LAST_KEY) || "null");
      if (lastOrder && (lastOrder.id || lastOrder.orderId)) {
        const orderId = lastOrder.id || lastOrder.orderId;
        if (!mergedMap.has(orderId)) {
          const normalized = {
            ...lastOrder,
            id: orderId,
            status: lastOrder.status || "baru"
          };
          mergedMap.set(orderId, normalized);
          primary.unshift(normalized);
          localStorage.setItem(ORDER_KEY, JSON.stringify(primary));
        }
      }
    } catch (e) {
      console.error("Gagal memuat pesanan:", e);
      return;
    }

    const orders = Array.from(mergedMap.values());
    let renderedNewCount = 0;
    let renderedProcessCount = 0;

    orders.forEach((order) => {
      if (!order || !order.id) return;
      if (order.status === "ditolak" || order.status === "selesai") return;

      const target =
        order.status === "siap"
          ? readyPanel
          : order.status === "diproses"
            ? processPanel
            : newPanel;

      if (!target) return;

      if (target === newPanel) renderedNewCount += 1;
      if (target === processPanel) renderedProcessCount += 1;

      const card = document.createElement("article");
      card.className = "oc";
      card.dataset.savedOrder = order.id;
      card.dataset.orderId = order.id;

      const header = document.createElement("div");
      header.className = "och";

      const titleWrap = document.createElement("div");
      const heading = document.createElement("h3");
      heading.className = "oct";
      heading.textContent = "#" + order.id + " · " + resolveBuyerName(order);
      titleWrap.appendChild(heading);

      const buyerEmail = resolveBuyerEmail(order);
      if (buyerEmail) {
        const emailEl = document.createElement("small");
        emailEl.className = "hdr-sub";
        emailEl.textContent = buyerEmail;
        titleWrap.appendChild(emailEl);
      }

      const slot = document.createElement("span");
      slot.className = "bdg by";
      slot.textContent = order.jam || order.time || "12.15";

      header.append(titleWrap, slot);

      const body = document.createElement("div");
      body.className = "ocb";

      const description = document.createElement("p");
      if (Array.isArray(order.items) && order.items.length > 0) {
        description.textContent = order.items
          .map((item) => (item.name || item.nama) + " ×" + (item.qty || 1))
          .join(", ");
      } else {
        description.textContent = order.itemsText || "Pesanan KantinKita";
      }

      const price = document.createElement("strong");
      price.textContent =
        "Rp " +
        Number(order.total || order.totalPrice || 0).toLocaleString("id-ID");

      body.append(description, price);

      if (order.payment || order.method) {
        const badge = document.createElement("span");
        badge.className = "bdg bg";
        badge.textContent = order.payment || `${order.method} · Lunas`;
        body.appendChild(badge);
      }

      if (order.catatan) {
        const note = document.createElement("p");
        note.style.fontSize = "11px";
        note.style.color = "#888";
        note.textContent = "Catatan: " + order.catatan;
        body.appendChild(note);
      }

      card.append(header, body);

      if (order.status === "baru" || !order.status) {
        const footer = document.createElement("div");
        footer.className = "ocf";

        ["order-reject", "order-accept"].forEach((action) => {
          const button = document.createElement("button");
          button.className =
            action === "order-accept" ? "btn bp2 bsm" : "btn bo bsm";
          button.dataset.action = action;
          button.dataset.orderId = order.id;
          button.textContent = action === "order-accept" ? "✓ Terima" : "Tolak";
          footer.appendChild(button);
        });

        card.appendChild(footer);
      }

      if (order.status === "diproses") {
        addReadyButton(card, order.id);
      }

      target.appendChild(card);
    });

    if (newPanel && renderedNewCount === 0 && !newPanel.querySelector(".oc")) {
      newPanel.innerHTML =
        '<div class="al ay2">Belum ada pesanan baru masuk.</div>';
    }

    if (processPanel && renderedProcessCount === 0 && !processPanel.querySelector(".oc")) {
      processPanel.innerHTML =
        '<div class="al ay2">Belum ada pesanan yang sedang diproses.</div>';
    }
  }

  loadSavedOrders();

  /* AKSI PESANAN */
  document.addEventListener("click", function (event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;

    const action = button.dataset.action;
    if (!["order-accept", "order-reject", "order-ready"].includes(action)) {
      return;
    }

    const id = button.dataset.orderId;
    const card = button.closest(".oc");
    if (!card || !id) return;

    if (action === "order-reject") {
      updateStoredOrder(id, "ditolak");
      card.remove();
      if (typeof Toast !== "undefined") Toast.show("Pesanan " + id + " ditolak.");
    }

    if (action === "order-accept") {
      updateStoredOrder(id, "diproses");
      addReadyButton(card, id);

      if (processPanel) {
        processPanel.querySelector(".al")?.remove();
        processPanel.appendChild(card);
      }

      updateGlobalStatus(3, "Dimasak");
      switchTab("o-proses");
      if (typeof Toast !== "undefined") {
        Toast.show("Pesanan " + id + " diterima & diproses.");
      }
    }

    if (action === "order-ready") {
      updateStoredOrder(id, "siap");

      const footer = card.querySelector(".ocf");
      if (footer) footer.replaceChildren();

      if (readyPanel) {
        readyPanel.querySelector(".al")?.remove();
        readyPanel.appendChild(card);
      }

      updateGlobalStatus(4, "Siap");
      switchTab("o-siap");
      if (typeof Toast !== "undefined") {
        Toast.show("Pesanan " + id + " siap diambil!");
      }
    }
  });

  if (processPanel) {
    processPanel.querySelectorAll(".oc").forEach((card) => {
      const id = getCardId(card);
      if (id) addReadyButton(card, id);
    });
  }

  /* KONFIRMASI PENGAMBILAN */
  const confirmButton = document.querySelector('[data-action="scan-confirm"]');
  if (confirmButton) {
    confirmButton.addEventListener("click", function () {
      const input = document.getElementById("scan-in");
      const id = input ? input.value.trim().toUpperCase() : "";

      if (!/^A-\d+$/.test(id)) {
        if (typeof Toast !== "undefined") {
          Toast.show("Masukkan nomor pesanan, contoh A-27.", "error");
        }
        return;
      }

      const matchingCard = Array.from(document.querySelectorAll(".oc")).find(
        (card) => getCardId(card) === id
      );

      if (!matchingCard || matchingCard.parentElement !== readyPanel) {
        if (typeof Toast !== "undefined") {
          Toast.show("Pesanan belum ditemukan di tab Siap.", "error");
        }
        return;
      }

      updateStoredOrder(id, "selesai");
      matchingCard.remove();

      updateGlobalStatus(5, "Diambil");
      if (typeof Modal !== "undefined") Modal.close("scanM");
      if (typeof Toast !== "undefined") Toast.show("Pesanan " + id + " sudah diambil.");
      if (input) input.value = "";
    });
  }
});