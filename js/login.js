"use strict";

// KANTINKITA - LOGIN

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

function formatNameFromEmail(email) {
  const localPart = email.split("@")[0] || "Pengguna";
  return (
    localPart
      .replace(/[._-]+/g, " ")
      .replace(/\s+/g, " ")
      .replace(/\b\w/g, (ch) => ch.toUpperCase())
      .trim() || localPart
  );
}

function deriveUserProfile(rawInput, explicitName = "") {
  const value = String(rawInput || "").trim();
  const cleanExplicitName = String(explicitName || "").trim();

  if (cleanExplicitName) {
    return {
      name: cleanExplicitName,
      email: isValidEmail(value) ? value.toLowerCase() : "",
      nim: isValidEmail(value) ? "" : value
    };
  }

  if (isValidEmail(value)) {
    const email = value.toLowerCase();
    return {
      name: formatNameFromEmail(email),
      email,
      nim: ""
    };
  }

  return {
    name: `Mahasiswa (${value || "Tanpa NIM"})`,
    email: "",
    nim: value
  };
}

document.addEventListener("DOMContentLoaded", function () {
  const form = document.getElementById("loginForm");
  const nim = document.getElementById("nim");
  const nameInput = document.getElementById("nama") || document.getElementById("buyer-name");
  const password = document.getElementById("pw");
  const showPassword = document.getElementById("showpw");
  const loginBtn = document.getElementById("loginBtn");

  if (!form || !nim || !password) {
    console.error("Form login tidak ditemukan!");
    return;
  }

  // TAMPILKAN / SEMBUNYIKAN PASSWORD
  if (showPassword) {
    showPassword.addEventListener("click", function () {
      const isHidden = password.type === "password";
      password.type = isHidden ? "text" : "password";
      showPassword.textContent = isHidden ? "Sembunyi" : "Lihat";
    });
  }

  // PROSES LOGIN
  form.addEventListener("submit", function (event) {
    event.preventDefault();

    const username = nim.value.trim();
    const kataSandi = password.value;
    const explicitName = nameInput ? nameInput.value.trim() : "";

    const errorNim = document.getElementById("e-nim");
    const errorPw = document.getElementById("e-pw");

    // Reset status error
    nim.classList.remove("err");
    password.classList.remove("err");

    if (errorNim) {
      errorNim.classList.remove("on");
      errorNim.setAttribute("hidden", "");
    }
    if (errorPw) {
      errorPw.classList.remove("on");
      errorPw.setAttribute("hidden", "");
    }

    // Validasi Input NIM / Email
    if (username === "") {
      nim.classList.add("err");
      if (errorNim) {
        errorNim.textContent = "Masukkan NIM atau email kampus yang valid.";
        errorNim.classList.add("on");
        errorNim.removeAttribute("hidden");
      }
      nim.focus();
      return;
    }

    // Validasi Password
    if (kataSandi.length < 6) {
      password.classList.add("err");
      if (errorPw) {
        errorPw.classList.add("on");
        errorPw.removeAttribute("hidden");
      }
      password.focus();
      return;
    }

    const originalBtnText = loginBtn?.querySelector(".btn-text")?.textContent;
    if (loginBtn) {
      loginBtn.disabled = true;
      loginBtn.classList.add("is-loading");
      const btnText = loginBtn.querySelector(".btn-text");
      if (btnText) btnText.textContent = "Memproses...";
    }

    const profile = deriveUserProfile(username, explicitName);
    const currentUser = {
      username,
      name: profile.name,
      email: profile.email,
      nim: profile.nim,
      role: "mahasiswa",
      loggedAt: new Date().toISOString()
    };

    try {
      localStorage.setItem("kk_current_user", JSON.stringify(currentUser));
      sessionStorage.setItem("kantinkita_user", JSON.stringify(currentUser));
    } catch (err) {
      console.error("Gagal menyimpan sesi login:", err);
    }

    setTimeout(function () {
      window.location.href = "html/beranda.html";
    }, 600);

    // Fallback keamanan jika navigasi gagal/tertahan
    setTimeout(function () {
      if (loginBtn && document.visibilityState === "visible") {
        loginBtn.disabled = false;
        loginBtn.classList.remove("is-loading");
        const btnText = loginBtn.querySelector(".btn-text");
        if (btnText && originalBtnText) btnText.textContent = originalBtnText;
      }
    }, 4000);
  });

  console.log("Login KantinKita siap!");
});