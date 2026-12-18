document.addEventListener("DOMContentLoaded", () => {
  const payTotal = document.getElementById("pay-total");
  const payTot2 = document.getElementById("pay-tot2");
  const payDetail = document.getElementById("pay-detail");
  const payBtn = document.getElementById("pay-btn");

  const ORDERS_KEY = "kantinkita_orders_v1";
  const LEGACY_ORDERS_KEY = "kk_orders";
  const LAST_ORDER_KEY = "kantinkita_last_order_v1";

  let selectedMethod = "QRIS";
  let isSubmitting = false;

  const safeEscape = (value = "") =>
    typeof window.escapeHtml === "function"
      ? window.escapeHtml(value)
      : String(value)
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");

  const currentUser =
    typeof window.getCurrentUser === "function"
      ? window.getCurrentUser()
      : { name: "Pengguna Tamu", email: "", username: "", role: "guest" };

  function readJsonArray(key) {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  // 1. Ambil data keranjang dari KantinCart atau Storage
  let cartItems =
    window.KantinCart && typeof window.KantinCart.getItems === "function"
      ? window.KantinCart.getItems()
      : [];

  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    cartItems = readJsonArray("kantinkita_cart_v1");
  }

  // 2. Ambil preferensi checkout (jam & catatan dari cart-page.js)
  let prefs = { jam: "12.15", catatan: "" };
  try {
    const parsedPrefs = JSON.parse(
      localStorage.getItem("kantinkita_checkout_prefs") || "{}"
    );
    if (parsedPrefs && typeof parsedPrefs === "object") {
      prefs = { ...prefs, ...parsedPrefs };
    }
  } catch (e) {
    console.error("Gagal membaca preferensi checkout:", e);
  }

  const rupiah = (num) => "Rp " + Number(num || 0).toLocaleString("id-ID");

  // Hitung subtotal & diskon jam 12.45 (10%)
  const subtotal = cartItems.reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.qty || 1),
    0
  );
  const diskon = prefs.jam === "12.45" ? Math.floor(subtotal * 0.1) : 0;
  const totalHarga = Math.max(0, subtotal - diskon);

  // 3. Render Detail Pesanan
  if (cartItems.length > 0 && payDetail) {
    payDetail.innerHTML = cartItems
      .map((item) => {
        const qty = Number(item.qty || 1);
        const price = Number(item.price || 0);
        return `
          <div class="pr">
            <span class="pl">${safeEscape(item.name || item.nama || "Menu")} ×${qty}</span>
            <span class="pv">${rupiah(price * qty)}</span>
          </div>
        `;
      })
      .join("");

    if (diskon > 0) {
      payDetail.innerHTML += `
        <div class="pr" style="color: #28a745;">
          <span class="pl">Diskon Jam (12.45)</span>
          <span class="pv">- ${rupiah(diskon)}</span>
        </div>
      `;
    }
  } else if (payDetail) {
    payDetail.innerHTML =
      '<p style="font-size: 13px; color: #888;">Keranjang belanjaan kamu kosong. Tambahkan menu dulu dari beranda.</p>';
  }

  if (payTotal) payTotal.textContent = rupiah(totalHarga);
  if (payTot2) payTot2.textContent = rupiah(totalHarga);

  // Isi otomatis input nama pemesan jika kosong & bukan tamu
  const initialNameInput = document.getElementById("buyer-name");
  if (
    initialNameInput &&
    !initialNameInput.value.trim() &&
    currentUser.name &&
    currentUser.name !== "Pengguna Tamu"
  ) {
    initialNameInput.value = currentUser.name;
  }

  // 4. Pilihan metode pembayaran
  const payOptions = document.querySelectorAll('[data-action="pay-select"]');
  payOptions.forEach((option) => {
    option.addEventListener("click", () => {
      payOptions.forEach((opt) => {
        opt.classList.remove("on");
        opt.setAttribute("aria-checked", "false");
      });

      option.classList.add("on");
      option.setAttribute("aria-checked", "true");

      const methodName = option.querySelector(".pn")?.textContent.trim();
      if (methodName) {
        selectedMethod = methodName;
      }
    });
  });

  // 5. Proses klik tombol Bayar Sekarang
  if (payBtn) {
    payBtn.addEventListener("click", (e) => {
      e.preventDefault();
      if (isSubmitting) return;

      if (!Array.isArray(cartItems) || cartItems.length === 0) {
        if (typeof Toast !== "undefined") Toast.show("Keranjang masih kosong!", "error");
        else alert("Keranjang masih kosong! Silakan pilih menu terlebih dahulu.");
        return;
      }

      isSubmitting = true;

      const nameInput = document.getElementById("buyer-name");
      const phoneInput = document.getElementById("buyer-phone");
      const notesInput = document.getElementById("buyer-notes");

      const typedName = nameInput ? nameInput.value.trim() : "";
      const fallbackUserName =
        currentUser.name && currentUser.name !== "Pengguna Tamu"
          ? currentUser.name
          : currentUser.email || "Pengguna Tamu";

      const buyerName = typedName || fallbackUserName;
      const buyerEmail = String(currentUser.email || "").trim().toLowerCase();
      const buyerPhone = phoneInput ? phoneInput.value.trim() : "-";
      const jamOrder = prefs.jam || "12.15";

      const normalizedItems = cartItems.map((item) => ({
        name: item.name || item.nama || "Menu",
        qty: Number(item.qty || 1),
        price: Number(item.price || 0)
      }));

      const itemsText = normalizedItems.map((i) => `${i.name} ×${i.qty}`).join(", ");
      const orderId = "A-" + Math.floor(10 + Math.random() * 90);

      const orderData = {
        id: orderId,
        orderId,
        name: buyerName,
        customerName: buyerName,
        customerEmail: buyerEmail,
        email: buyerEmail,
        phone: buyerPhone,
        items: normalizedItems,
        itemsText,
        subtotal,
        discount: diskon,
        total: totalHarga,
        totalPrice: totalHarga,
        totalText: rupiah(totalHarga),
        jam: jamOrder,
        time: jamOrder,
        catatan: notesInput ? notesInput.value.trim() : prefs.catatan || "",
        method: selectedMethod,
        payment: `${selectedMethod} · Lunas`,
        createdAt: Date.now(),
        status: "baru"
      };

      try {
        localStorage.setItem(LAST_ORDER_KEY, JSON.stringify(orderData));

        [ORDERS_KEY, LEGACY_ORDERS_KEY].forEach((key) => {
          const list = readJsonArray(key).filter(
            (item) => (item?.id || item?.orderId) !== orderId
          );
          list.unshift(orderData);
          localStorage.setItem(key, JSON.stringify(list));
        });
      } catch (err) {
        console.error("Gagal menyimpan pesanan:", err);
      }

      // Kosongkan keranjang belanja
      if (window.KantinCart && typeof window.KantinCart.clearCart === "function") {
        window.KantinCart.clearCart();
      } else {
        localStorage.removeItem("kantinkita_cart_v1");
      }

      payBtn.disabled = true;
      payBtn.textContent = "Memproses Pesanan...";

      setTimeout(() => {
        if (typeof Toast !== "undefined") Toast.show("Pembayaran Berhasil! 🎉");
        window.location.href = "status.html";
      }, 1000);
    });
  }
});