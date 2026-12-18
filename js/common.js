"use strict";

/* =========================================
   KANTINKITA - COMMON.JS
   NAVIGASI & HELPER SELURUH FITUR
========================================= */

const USER_STORAGE_KEY = "kk_current_user";
const LEGACY_USER_STORAGE_KEY = "kantinkita_user";

// DAFTAR HALAMAN (Cukup tulis nama file tanpa folder html/)
const pages = {
  login: "../index.html",         // Pindah keluar ke root (dari folder html/)
  beranda: "beranda.html",
  cari: "cari.html",
  menu: "menu-stan.html",
  keranjang: "keranjang.html",
  bayar: "pembayaran.html",
  pembayaran: "pembayaran.html",
  status: "status.html",
  dasbor: "dasbor-stan.html",
  laporan: "laporan.html"
};

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function deriveNameFromUsername(raw = "") {
  const value = String(raw || "").trim();
  if (!value) return "Pengguna Tamu";

  const base = value.includes("@") ? value.split("@")[0] : value;
  return (
    base
      .replace(/[._-]+/g, " ")
      .replace(/\s+/g, " ")
      .replace(/\b\w/g, (ch) => ch.toUpperCase())
      .trim() || "Pengguna Tamu"
  );
}

function getCurrentUser() {
  const candidates = [
    localStorage.getItem(USER_STORAGE_KEY),
    sessionStorage.getItem(LEGACY_USER_STORAGE_KEY),
    localStorage.getItem(LEGACY_USER_STORAGE_KEY)
  ];

  for (const raw of candidates) {
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") continue;

      const rawUsername = String(parsed.username || "").trim();
      const email = String(
        parsed.email || (rawUsername.includes("@") ? rawUsername : "")
      )
        .trim()
        .toLowerCase();
      const rawName = String(parsed.name || rawUsername || parsed.nim || "").trim();

      if (rawName || email) {
        return {
          username: rawUsername || email || rawName,
          name: parsed.name
            ? String(parsed.name).trim()
            : deriveNameFromUsername(rawName || email),
          email,
          nim: String(parsed.nim || "").trim(),
          role: String(parsed.role || "mahasiswa").trim()
        };
      }
    } catch (_) {
      // Abaikan data sesi yang rusak
    }
  }

  return {
    username: "",
    name: "Pengguna Tamu",
    email: "",
    nim: "",
    role: "guest"
  };
}

function logoutUser() {
  localStorage.removeItem(USER_STORAGE_KEY);
  localStorage.removeItem(LEGACY_USER_STORAGE_KEY);
  sessionStorage.removeItem(USER_STORAGE_KEY);
  sessionStorage.removeItem(LEGACY_USER_STORAGE_KEY);
}

function resolvePageUrl(page) {
  const tujuan = pages[page];
  if (!tujuan) return "";

  if (page === "login" && !window.location.pathname.includes("/html/")) {
    return "index.html";
  }

  return tujuan;
}

// FUNGSI PINDAH HALAMAN DENGAN PROTEKSI DOUBLE-CLICK
function go(page, buttonElement) {
  const tujuan = resolvePageUrl(page);

  if (!tujuan) {
    console.error("Halaman tidak ditemukan:", page);
    return;
  }

  if (page === "login") {
    logoutUser();
  }

  // Mencegah klik berulang saat navigasi berjalan
  if (buttonElement) {
    buttonElement.disabled = true;
    buttonElement.classList.add("is-loading");
  }

  window.location.href = tujuan;
}

// HAMBURGER MENU / DRAWER
const Drawer = {
  open() {
    document.getElementById("drw")?.classList.add("on");
    document.getElementById("ov")?.classList.add("on");
    document.body.style.overflow = "hidden"; // Mencegah scroll di background
  },

  close() {
    document.getElementById("drw")?.classList.remove("on");
    document.getElementById("ov")?.classList.remove("on");
    document.body.style.overflow = "";
  }
};

// NOTIFIKASI TOAST DENGAN DUKUNGAN ANTIMENUMPUK
const Toast = {
  show(message, type = "success") {
    const container = document.getElementById("tc");

    if (!container) {
      console.log(`[Toast - ${type}]: ${message}`);
      return;
    }

    const toast = document.createElement("div");
    toast.className = "toast";

    if (type === "error") {
      toast.classList.add("err");
    }

    toast.textContent = message;
    container.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.add("on");
    });

    setTimeout(() => {
      toast.classList.remove("on");
      setTimeout(() => {
        toast.remove();
      }, 300);
    }, 3000);
  }
};

// POPUP / MODAL
const Modal = {
  open(id) {
    const targetModal = document.getElementById(id);
    if (targetModal) {
      targetModal.classList.add("on");
      document.body.style.overflow = "hidden";
    }
  },

  close(id) {
    const targetModal = document.getElementById(id);
    if (targetModal) {
      targetModal.classList.remove("on");
      document.body.style.overflow = "";
    }
  }
};

// ========================================================
// TAHAP SPRINT PERBAIKAN: HELPER GLOBAL SPINNER & DISABLED
// ========================================================
const UIHelpers = {
  setLoading(buttonEl, isLoading, textOverride = "Memproses...") {
    if (!buttonEl) return;

    const btnText = buttonEl.querySelector(".btn-text") || buttonEl;

    if (isLoading) {
      buttonEl.disabled = true;
      buttonEl.classList.add("is-loading");
      if (!buttonEl.dataset.originalText) {
        buttonEl.dataset.originalText = btnText.textContent;
      }
      btnText.textContent = textOverride;
    } else {
      buttonEl.disabled = false;
      buttonEl.classList.remove("is-loading");
      if (buttonEl.dataset.originalText) {
        btnText.textContent = buttonEl.dataset.originalText;
        delete buttonEl.dataset.originalText;
      }
    }
  }
};

// MENANGANI SEMUA TOMBOL NAVIGASI & AKSIS
document.addEventListener("click", function (event) {
  const button = event.target.closest("[data-action]");

  if (!button) return;

  const action = button.dataset.action;

  switch (action) {
    case "go":
      event.preventDefault();
      go(button.dataset.target, button);
      break;

    case "drawer-open":
      Drawer.open();
      break;

    case "drawer-close":
      Drawer.close();
      break;

    case "modal-open":
      Modal.open(button.dataset.modal);
      break;

    case "modal-close":
      Modal.close(button.dataset.modal);
      break;

    case "modal-overlay-close":
      if (event.target === button) {
        Modal.close(button.dataset.modal);
      }
      break;
  }
});

// TUTUP MENU DAN POPUP DENGAN ESC
document.addEventListener("keydown", function (event) {
  if (event.key === "Escape") {
    Drawer.close();

    document.querySelectorAll(".mb.on, .modal.on").forEach((modal) => {
      Modal.close(modal.id);
    });
  }
});

// Ekspor ke Window Global
window.UIHelpers = UIHelpers;
window.Toast = Toast;
window.Drawer = Drawer;
window.Modal = Modal;
window.escapeHtml = escapeHtml;
window.getCurrentUser = getCurrentUser;
window.logoutUser = logoutUser;

console.log("KantinKita common.js berhasil dijalankan!");