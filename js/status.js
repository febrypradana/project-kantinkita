"use strict";

/* KANTINKITA - STATUS PESANAN */

document.addEventListener("DOMContentLoaded", function () {
  const ORDER_KEY = "kantinkita_last_order_v1";

  let selectedRating = 0;
  let order = null;

  function getOrder() {
    try {
      return JSON.parse(localStorage.getItem(ORDER_KEY) || "null");
    } catch {
      return null;
    }
  }

  const title = document.querySelector("#s-status .hdr-title");
  const subtitle = document.querySelector("#s-status .hdr-sub");
  const timer = document.getElementById("status-timer");
  const statusNote = document.querySelector(".al.ag2, .al.ay2");

  let detail = document.getElementById("status-order-detail");
  if (!detail) {
    detail = document.querySelector("#s-status .page .sec:nth-of-type(4)");
  }

  function rupiah(number) {
    return "Rp " + Number(number || 0).toLocaleString("id-ID");
  }

  function makeRow(label, value, isTotal = false) {
    const row = document.createElement("div");
    row.className = isTotal ? "pt" : "pr";

    const left = document.createElement("span");
    left.className = "pl";
    left.textContent = label;

    const right = document.createElement("span");
    right.className = "pv";
    right.textContent = value;

    row.append(left, right);
    return row;
  }

  /* RENDER INDIKATOR ALUR PESANAN (STEPS 1-5 REAL-TIME) */
  function updateStepsUI(currentStatus) {
    const steps = document.querySelectorAll(".steps .stp, .sec .stepper .step, .alur-item");

    // Ambil data status yang disinkronkan oleh penjual dari seller.js
    const globalStatus = localStorage.getItem("kantinkita_order_status");
    let activeIndex = 0; // Default: Step 1 (Diterima)

    if (globalStatus) {
      try {
        const parsed = JSON.parse(globalStatus);
        if (parsed.step) activeIndex = Number(parsed.step) - 1;
      } catch (e) {}
    } else {
      if (currentStatus === "konfirmasi") activeIndex = 1;
      else if (currentStatus === "diproses" || currentStatus === "dimasak") activeIndex = 2;
      else if (currentStatus === "siap") activeIndex = 3;
      else if (currentStatus === "selesai" || currentStatus === "diambil") activeIndex = 4;
    }

    steps.forEach((stp, idx) => {
      const numSpan = stp.querySelector(".sd2, .step-num");
      if (idx < activeIndex) {
        stp.className = "stp dn active completed"; // Step yang sudah dilewati
        if (numSpan) numSpan.textContent = "✓";
      } else if (idx === activeIndex) {
        stp.className = "stp ac active on"; // Step yang sedang berjalan
        if (numSpan) numSpan.textContent = "✓";
      } else {
        stp.className = "stp"; // Step yang belum
        if (numSpan) numSpan.textContent = String(idx + 1);
      }
    });

    // Perbarui Pesan Notifikasi & Teks Timer Atas
    if (statusNote) {
      if (activeIndex === 0) {
        statusNote.textContent = "⏳ Menunggu konfirmasi dari penjual...";
      } else if (activeIndex === 1 || activeIndex === 2) {
        statusNote.textContent = "👨‍🍳 Pesanan sedang disiapkan & dimasak oleh penjual.";
      } else if (activeIndex === 3) {
        statusNote.textContent = "🔔 Pesanan kamu sudah SIAP! Silakan ambil di stan.";
        statusNote.style.background = "#d4edda";
        statusNote.style.color = "#155724";
      } else if (activeIndex >= 4) {
        statusNote.textContent = "🎉 Pesanan sudah selesai diambil. Terima kasih!";
        statusNote.style.background = "#d4edda";
        statusNote.style.color = "#155724";
      }
    }

    return activeIndex;
  }

  /* RENDER DETAIL PESANAN DINAMIS */
  function renderOrderDetail() {
    order = getOrder();

    // Default jika belum ada order tersimpan
    const orderId = order ? (order.id || order.orderId || "A-27") : "A-27";

    if (title) title.textContent = "Pesanan #" + orderId;
    if (subtitle) subtitle.textContent = "Stan KantinKita";

    // Update Kode Pengambilan (#A-27)
    const codeElements = document.querySelectorAll(".cdn .cdnn, #status-code");
    codeElements.forEach(el => {
      if (el.id !== "status-timer") el.textContent = orderId;
    });

    const pickup = document.querySelector(".cdnl");
    if (pickup && order) {
      pickup.textContent = "Slot " + (order.jam || "12.15") + " · Gedung B";
    }

    const savedMethod = localStorage.getItem("kantinkita_selected_payment") || (order ? order.method : "QRIS");

    updateStepsUI(order ? order.status : "baru");

    // Render Rincian Makanan
    if (detail) {
      detail.replaceChildren();

      const heading = document.createElement("h2");
      heading.className = "stit";
      heading.textContent = "Detail Pesanan";
      detail.appendChild(heading);

      const itemsList = order ? (order.items || order.cart || []) : [];

      if (Array.isArray(itemsList) && itemsList.length > 0) {
        let calculatedTotal = 0;

        itemsList.forEach(item => {
          const qty = Number(item.qty || item.quantity || 1);
          const price = Number(item.price || item.harga || 0);
          const subtotal = price * qty;
          calculatedTotal += subtotal;

          detail.appendChild(
            makeRow(
              (item.name || item.nama) + " ×" + qty,
              rupiah(subtotal)
            )
          );
        });

        const discountVal = Number(order.discount || order.diskon || 0);
        if (discountVal > 0) {
          detail.appendChild(makeRow("Diskon", "- " + rupiah(discountVal)));
        }

        let finalTotal = calculatedTotal - discountVal;
        if (order && order.total !== undefined && order.total !== null) {
          finalTotal = Number(order.total);
        }

        detail.appendChild(makeRow("Total", rupiah(finalTotal), true));
        detail.appendChild(makeRow("Pembayaran", savedMethod));
      } else {
        detail.appendChild(makeRow("Status", "Menunggu konfirmasi pesanan..."));
      }
    }
  }

  /* REFRESH TIMER & ALUR SECARA REAL-TIME */
  function refreshOrder() {
    order = getOrder();
    const activeIndex = updateStepsUI(order ? order.status : "baru");

    if (!timer) return;

    // KONTROL TEKS TIMER ATAS BERDASARKAN STATUS NYATA
    if (activeIndex >= 4) {
      timer.textContent = "Selesai";
      return;
    }

    if (activeIndex === 3) {
      timer.textContent = "Siap!";
      return;
    }

    // Hitung mundur waktu hanya berjalan saat pesanan masih dalam proses
    const createdAt = Number(order ? order.createdAt : Date.now()) || Date.now();
    const remaining = Math.max(0, createdAt + 8 * 60 * 1000 - Date.now());

    const minutes = Math.floor(remaining / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);

    timer.textContent = minutes + ":" + String(seconds).padStart(2, "0");
  }

  renderOrderDetail();
  setInterval(refreshOrder, 1000);

  // Dengarkan sinyal saat penjual menekan tombol di Dasbor Stan
  window.addEventListener("storage", function () {
    renderOrderDetail();
    refreshOrder();
  });

  /* RATING BINTANG */
  const stars = document.querySelectorAll('[data-action="rating-star"]');
  stars.forEach(star => {
    star.addEventListener("click", function () {
      selectedRating = Number(star.dataset.rating);
      stars.forEach(s => {
        s.textContent = Number(s.dataset.rating) <= selectedRating ? "★" : "☆";
      });
    });
  });

  const submit = document.querySelector('[data-action="rating-submit"]');
  if (submit) {
    submit.addEventListener("click", function () {
      if (selectedRating < 1) {
        if (typeof Toast !== "undefined") Toast.show("Pilih bintang dahulu.", "error");
        return;
      }
      if (typeof Modal !== "undefined") Modal.close("ratingM");
      if (typeof Toast !== "undefined") Toast.show("Terima kasih atas rating kamu!");
    });
  }
});