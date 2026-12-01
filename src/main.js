import { createClient } from "@supabase/supabase-js";
import * as XLSX from "xlsx-js-style";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import "./style.css";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY;
const configured = Boolean(
  SUPABASE_URL &&
    SUPABASE_KEY &&
    !SUPABASE_URL.includes("YOUR_") &&
    !SUPABASE_KEY.includes("YOUR_")
);
const supabase = configured ? createClient(SUPABASE_URL, SUPABASE_KEY) : null;
const $ = (s, root = document) => root.querySelector(s);
const money = (n) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(n || 0));
const dateTime = (v) =>
  v
    ? new Intl.DateTimeFormat("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(v))
    : "-";
const dateOnly = (v) =>
  v
    ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(
        new Date(v)
      )
    : "-";
const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[
        c
      ])
  );
const STATUS = {
  waiting: "Menunggu",
  preparing: "Diproses",
  ready: "Siap",
  delivering: "Dalam pengantaran",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};
const STATUS_CLASS = {
  waiting: "warning",
  preparing: "info",
  ready: "success",
  delivering: "primary",
  completed: "secondary",
  cancelled: "danger",
};
const state = {
  session: null,
  profile: null,
  page: "dashboard",
  orders: [],
  menus: [],
  users: [],
  selectedOrder: null,
  search: "",
  statusFilter: "",
  historyDate: "",
  realtime: null,
  authMode: "login",
};
function toast(message, type = "success") {
  const host = $("#toastHost");
  if (!host) return;
  const el = document.createElement("div");
  el.className = `toast-message ${type}`;
  el.innerHTML = `<i class="bi ${
    type === "success" ? "bi-check-circle-fill" : "bi-exclamation-circle-fill"
  }"></i><span>${escapeHtml(message)}</span>`;
  host.append(el);
  setTimeout(() => el.remove(), 3500);
}
function isOwner() {
  return state.profile?.role === "owner";
}
function statusBadge(status) {
  return `<span class="status-badge ${STATUS_CLASS[status] || "secondary"}">${
    STATUS[status] || escapeHtml(status)
  }</span>`;
}
function initials(name = "KL") {
  return name
    .split(" ")
    .map((x) => x[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}
function navItem(page, icon, label) {
  return `<button class="nav-link ${
    state.page === page ? "active" : ""
  }" data-page="${page}"><i class="bi ${icon}"></i><span>${label}</span></button>`;
}

function renderLogin() {
  const app = $("#app");

  if (state.authMode === "forgot") {
    app.innerHTML = `
      <div class="login-screen">
        <div class="login-card">
          <div class="login-brand">
            <div class="brand-mark"><img src="/logo-kantin-lestari.webp" alt="Logo Kantin Lestari" class="brand-logo"></div>
          </div>
          <div class="login-intro">
            <span class="eyebrow">PEMULIHAN AKUN</span>
            <h1>Lupa password?</h1>
            <p>Masukkan email akun Owner untuk menerima tautan reset password.</p>
          </div>
          <form id="forgotForm">
            <label class="form-label">Email</label>
            <input class="form-control" type="email" name="email" required placeholder="nama@email.com">
            <div class="login-error" id="authMessage"></div>
            <button class="btn btn-primary-green w-100 mt-4" type="submit">
              Kirim Link Reset
            </button>
          </form>
          <p class="login-foot">
            <a href="#" id="backToLogin">← Kembali ke login</a>
          </p>
        </div>
      </div>
      <div id="toastHost" class="toast-host"></div>
    `;

    $("#backToLogin").onclick = (e) => {
      e.preventDefault();
      state.authMode = "login";
      renderLogin();
    };

    $("#forgotForm").onsubmit = async (e) => {
      e.preventDefault();
      const btn = e.currentTarget.querySelector('button[type="submit"]');
      const email = new FormData(e.currentTarget).get("email").trim();

      btn.disabled = true;
      btn.textContent = "Mengirim...";

      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + "/",
      });

      btn.disabled = false;
      btn.textContent = "Kirim Link Reset";

      $("#authMessage").textContent = error
        ? error.message
        : "Jika email terdaftar, tautan reset password akan dikirim. Silakan periksa Gmail.";
    };

    return;
  }

  if (state.authMode === "reset") {
    app.innerHTML = `
      <div class="login-screen">
        <div class="login-card">
          <div class="login-brand">
            <div class="brand-mark"><img src="/logo-kantin-lestari.webp" alt="Logo Kantin Lestari" class="brand-logo"></div>
          </div>
          <div class="login-intro">
            <span class="eyebrow">PEMULIHAN AKUN</span>
            <h1>Buat password baru</h1>
            <p>Masukkan password baru untuk akun Kantin Lestari.</p>
          </div>
          <form id="resetForm">
            <label class="form-label">Password baru</label>
            <input class="form-control" type="password" name="password" required minlength="8" placeholder="Minimal 8 karakter">
            <label class="form-label mt-3">Konfirmasi password</label>
            <input class="form-control" type="password" name="confirmPassword" required minlength="8" placeholder="Ulangi password baru">
            <div class="login-error" id="authMessage"></div>
            <button class="btn btn-primary-green w-100 mt-4" type="submit">
              Simpan Password Baru
            </button>
          </form>
        </div>
      </div>
      <div id="toastHost" class="toast-host"></div>
    `;

    $("#resetForm").onsubmit = async (e) => {
      e.preventDefault();

      const fd = new FormData(e.currentTarget);
      const password = fd.get("password");
      const confirmPassword = fd.get("confirmPassword");
      const btn = e.currentTarget.querySelector('button[type="submit"]');

      if (password !== confirmPassword) {
        $("#authMessage").textContent = "Konfirmasi password tidak sama.";
        return;
      }

      btn.disabled = true;
      btn.textContent = "Menyimpan...";

      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        $("#authMessage").textContent = error.message;
        btn.disabled = false;
        btn.textContent = "Simpan Password Baru";
        return;
      }

      state.authMode = "login";
      await supabase.auth.signOut();
      renderLogin();
      toast("Password berhasil diperbarui. Silakan login kembali.");
    };

    return;
  }

  app.innerHTML = `
    <div class="login-screen">
      <div class="login-card">
        <div class="login-brand">
          <div class="brand-mark"><img src="/logo-kantin-lestari.webp" alt="Logo Kantin Lestari" class="brand-logo"></div>
        </div>
        <div class="login-intro">
          <span class="eyebrow">SELAMAT DATANG KEMBALI</span>
          <h1>Masuk ke ruang kerja</h1>
          <p>Kelola pesanan kantin dengan lebih mudah dan teratur.</p>
        </div>
        ${
          !configured
            ? `
          <div class="setup-alert">
            <i class="bi bi-gear"></i>
            <div>
              <strong>Konfigurasi Supabase diperlukan</strong>
              <p>Periksa konfigurasi pada file .env.</p>
            </div>
          </div>`
            : ""
        }
        <form id="loginForm">
          <label class="form-label">Email</label>
          <div class="input-icon">
            <i class="bi bi-envelope"></i>
            <input class="form-control" type="email" name="email" required placeholder="nama@email.com">
          </div>
          <label class="form-label mt-3">Password</label>
          <div class="input-icon">
            <i class="bi bi-lock"></i>
            <input class="form-control" type="password" name="password" required placeholder="Masukkan password">
          </div>
          <div class="text-end mt-2">
            <a href="#" id="forgotPasswordLink">Lupa password?</a>
          </div>
          <div class="login-error" id="loginError"></div>
          <button class="btn btn-primary-green w-100 mt-4" type="submit" ${
            !configured ? "disabled" : ""
          }>
            Masuk <i class="bi bi-arrow-right"></i>
          </button>
        </form>
        <p class="login-foot">Akses terbatas untuk pemilik dan karyawan Kantin Lestari.</p>
      </div>
      <div class="login-decoration">
        <div class="deco-circle one"></div>
        <div class="deco-circle two"></div>
        <div class="deco-copy">
          <i class="bi bi-quote"></i>
          <h2>Operasional lebih rapi,<br>pelayanan lebih berarti.</h2>
          <p>Satu ruang kerja untuk seluruh pesanan Kantin Lestari.</p>
        </div>
      </div>
    </div>
    <div id="toastHost" class="toast-host"></div>
  `;

  $("#forgotPasswordLink").onclick = (e) => {
    e.preventDefault();
    state.authMode = "forgot";
    renderLogin();
  };

  $("#loginForm").onsubmit = async (e) => {
    e.preventDefault();
    if (!supabase) return;

    const btn = $('button[type="submit"]', e.currentTarget);
    const fd = new FormData(e.currentTarget);

    btn.disabled = true;
    btn.textContent = "Memeriksa...";

    const { error } = await supabase.auth.signInWithPassword({
      email: fd.get("email"),
      password: fd.get("password"),
    });

    if (error) {
      $("#loginError").textContent =
        "Email atau password tidak sesuai. Silakan coba lagi.";
      btn.disabled = false;
      btn.innerHTML = 'Masuk <i class="bi bi-arrow-right"></i>';
    }
  };
}

function pageTitle() {
  return (
    {
      dashboard: "Dashboard",
      create: "Input Pesanan",
      orders: "Antrean Pesanan",
      detail: "Detail Pesanan",
      history: "Riwayat Pesanan",
      menus: "Manajemen Menu",
      users: "Manajemen Pengguna",
      reports: "Rekap Bulanan",
    }[state.page] || "Dashboard"
  );
}
function pageContent() {
  if (state.page === "dashboard") return dashboardSkeleton();
  if (state.page === "create") return createPage();
  if (state.page === "orders") return ordersPage(false);
  if (state.page === "history") return ordersPage(true);
  if (state.page === "detail") return detailPage();
  if (state.page === "menus") return menusPage();
  if (state.page === "reports" && isOwner()) return reportsPage();
  if (state.page === "users" && isOwner()) return usersPage();
  return `<div class="empty-state"><i class="bi bi-lock"></i><h3>Akses tidak tersedia</h3><p>Halaman ini hanya dapat diakses oleh pemilik.</p></div>`;
}

function render() {
  const app = $("#app");

  app.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar" id="sidebar">
        <div class="brand">
          <div class="brand-mark">
            <img src="/logo-kantin-lestari.webp" alt="Logo Kantin Lestari" class="brand-logo">
          </div>
          <div>
            <strong>Kantin Lestari</strong>
          </div>
        </div>

        <div class="nav-caption">MENU UTAMA</div>
        <nav>
          ${navItem("dashboard", "bi-grid", "Dashboard")}
          ${navItem("create", "bi-plus-circle", "Input Pesanan")}
          ${navItem("orders", "bi-receipt", "Antrean Pesanan")}
          ${navItem("history", "bi-clock-history", "Riwayat Pesanan")}
          ${navItem("menus", "bi-menu-button-wide", "Manajemen Menu")}
          ${
            isOwner()
              ? navItem("reports", "bi-file-earmark-excel", "Rekap Bulanan")
              : ""
          }
          ${
            isOwner() ? navItem("users", "bi-people", "Manajemen Pengguna") : ""
          }
        </nav>

        <div class="sidebar-bottom">
          <div class="help-card">
            <i class="bi bi-info-circle"></i>
            <strong>Informasi Sistem</strong>
            <span>Kelola operasional Kantin Lestari dengan lebih mudah.</span>
          </div>

          <div class="profile-mini">
            <div class="avatar">
              ${initials(state.profile?.name)}
            </div>
            <div class="profile-copy">
              <strong>${escapeHtml(state.profile?.name || "Pengguna")}</strong>
              <small>${isOwner() ? "Pemilik" : "Karyawan"}</small>
            </div>
            <button class="icon-button" id="logoutBtn" title="Keluar">
              <i class="bi bi-box-arrow-right"></i>
            </button>
          </div>
        </div>
      </aside>

      <main class="main-area">
        <header class="topbar">
          <button class="icon-button mobile-menu" id="menuToggle">
            <i class="bi bi-list"></i>
          </button>

          <div>
            <h1>${pageTitle()}</h1>
            <small class="muted">Kantin Lestari</small>
          </div>

          <div class="topbar-right">
            <span class="live-indicator">
              <i></i> Sistem aktif
            </span>
          </div>
        </header>

        <section class="page-content">
          ${pageContent()}
        </section>
      </main>
    </div>

    <div id="modalHost" class="modal-backdrop-custom"></div>
    <div id="toastHost" class="toast-host"></div>
  `;

  bindShell();

  if (state.page === "dashboard") loadDashboard();
  if (state.page === "create") loadMenuOptions();
  if (state.page === "orders" || state.page === "history") loadOrders();
  if (state.page === "menus") loadMenus();
  if (state.page === "users" && isOwner()) loadUsers();
  if (state.page === "reports" && isOwner()) loadReports();
}
function reportsPage() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const year = now.getFullYear();

  return `
    <div class="content-card">
      <div class="section-heading">
        <div>
          <h3>Rekap Bulanan Kantin Lestari</h3>
          <p>Laporan transaksi dan penjualan kantin.</p>
        </div>
        <button class="btn btn-primary-green" id="exportReportBtn" type="button">
          <i class="bi bi-file-earmark-excel"></i>
          Download Excel
        </button>
      </div>

      <div class="row g-3 mb-4">
        <div class="col-md-6">
          <label class="form-label" for="reportMonth">Pilih Bulan</label>
          <input
            type="month"
            class="form-control"
            id="reportMonth"
            value="${year}-${month}"
          >
        </div>
      </div>

      <div class="stats-grid report-stats-grid" id="reportStats">
        <div class="stat-card skeleton"></div>
        <div class="stat-card skeleton"></div>
        <div class="stat-card skeleton"></div>
      </div>

      <div class="content-card mt-4">
        <h3>Rincian Pesanan</h3>
        <div id="reportTable" class="table-responsive">
          <div class="loading-line">Memuat laporan...</div>
        </div>
      </div>
      <p class="report-note">Pendapatan dihitung dari pesanan berstatus Selesai. File Excel merupakan snapshot saat tombol diunduh.</p>
    </div>
  `;
}

function getReportDateRange(selectedMonth) {
  const [year, month] = selectedMonth.split("-").map(Number);
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 1);
  return { startDate, endDate };
}

async function fetchMonthlyOrders(selectedMonth) {
  const { startDate, endDate } = getReportDateRange(selectedMonth);

  return await supabase
    .from("orders")
    .select(`
      id,
      order_number,
      customer_name,
      status,
      created_at,
      order_items(menu_name, quantity, unit_price)
    `)
    .gte("created_at", startDate.toISOString())
    .lt("created_at", endDate.toISOString())
    .order("created_at", { ascending: true });
}

function getReportOrderTotal(order) {
  return (order.order_items || []).reduce(
    (total, item) =>
      total + Number(item.quantity || 0) * Number(item.unit_price || 0),
    0
  );
}

async function loadReports() {
  const monthInput = $("#reportMonth");
  const statsContainer = $("#reportStats");
  const tableContainer = $("#reportTable");

  if (!monthInput || !statsContainer || !tableContainer) return;

  const selectedMonth = monthInput.value;
  if (!selectedMonth) return;

  statsContainer.innerHTML = `
    <div class="stat-card skeleton"></div>
    <div class="stat-card skeleton"></div>
    <div class="stat-card skeleton"></div>
  `;
  tableContainer.innerHTML = '<div class="loading-line">Memuat laporan...</div>';

  const { data, error } = await fetchMonthlyOrders(selectedMonth);

  if (error) {
    statsContainer.innerHTML = "";
    tableContainer.innerHTML = emptyTable("Gagal mengambil data laporan.");
    return toast(error.message, "error");
  }

  const orders = data || [];
  const completedOrders = orders.filter(
    (order) => order.status === "completed"
  );
  const totalRevenue = completedOrders.reduce(
    (total, order) => total + getReportOrderTotal(order),
    0
  );

  statsContainer.innerHTML = `
    <div class="stat-card">
      <div class="stat-top"><span>Total Pesanan</span></div>
      <strong>${orders.length}</strong>
      <small>Semua status</small>
    </div>
    <div class="stat-card">
      <div class="stat-top"><span>Pesanan Selesai</span></div>
      <strong>${completedOrders.length}</strong>
      <small>Transaksi selesai</small>
    </div>
    <div class="stat-card">
      <div class="stat-top"><span>Total Pendapatan</span></div>
      <strong>${money(totalRevenue)}</strong>
      <small>Dari pesanan selesai</small>
    </div>
  `;

  tableContainer.innerHTML = orders.length
    ? `
      <table class="table data-table">
        <thead>
          <tr>
            <th>Tanggal</th>
            <th>No. Pesanan</th>
            <th>Pelanggan</th>
            <th>Status</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          ${orders.map((order) => `
            <tr>
              <td>${dateTime(order.created_at)}</td>
              <td>${escapeHtml(order.order_number || "-")}</td>
              <td>${escapeHtml(order.customer_name || "-")}</td>
              <td>${statusBadge(order.status)}</td>
              <td>${money(getReportOrderTotal(order))}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `
    : emptyTable("Belum ada pesanan pada bulan ini.");
}

async function exportMonthlyReport() {
  const selectedMonth = $("#reportMonth")?.value;
  if (!selectedMonth) return toast("Pilih bulan terlebih dahulu.", "error");

  const button = $("#exportReportBtn");
  if (button) {
    button.disabled = true;
    button.innerHTML =
      '<span class="spinner-border spinner-border-sm me-2"></span>Menyiapkan Excel...';
  }

  try {
    const { data, error } = await fetchMonthlyOrders(selectedMonth);
    if (error) throw error;

    const orders = data || [];
    const completedOrders = orders.filter(
      (order) => order.status === "completed"
    );
    const totalRevenue = completedOrders.reduce(
      (total, order) => total + getReportOrderTotal(order),
      0
    );
    const monthLabel = new Intl.DateTimeFormat("id-ID", {
      month: "long",
      year: "numeric",
    }).format(new Date(`${selectedMonth}-01T00:00:00`));

    const summaryRows = [
      ["REKAP BULANAN KANTIN LESTARI"],
      [`Periode: ${monthLabel}`],
      ["Keterangan: Pendapatan diakui hanya dari pesanan berstatus Selesai."],
      [],
      ["RINGKASAN"],
      [
        "Total Pesanan", orders.length,
        "Pesanan Selesai", completedOrders.length,
        "Total Pendapatan", totalRevenue,
      ],
      [],
      [
        "TANGGAL", "NOMOR PESANAN", "PELANGGAN", "STATUS",
        "TOTAL PESANAN", "PENDAPATAN DIAKUI",
      ],
    ];

    const detailRows = [
      ["RINCIAN MENU KANTIN LESTARI"],
      [`Periode: ${monthLabel}`],
      [],
      [
        "TANGGAL", "NOMOR PESANAN", "PELANGGAN", "STATUS",
        "NAMA MENU", "JUMLAH", "HARGA SATUAN", "SUBTOTAL",
      ],
    ];

    orders.forEach((order) => {
      const orderTotal = getReportOrderTotal(order);
      const completed = order.status === "completed";

      summaryRows.push([
        dateTime(order.created_at),
        order.order_number || "-",
        order.customer_name || "-",
        STATUS[order.status] || order.status || "-",
        orderTotal,
        completed ? orderTotal : 0,
      ]);

      (order.order_items || []).forEach((item) => {
        detailRows.push([
          dateTime(order.created_at),
          order.order_number || "-",
          order.customer_name || "-",
          STATUS[order.status] || order.status || "-",
          item.menu_name || "-",
          Number(item.quantity || 0),
          Number(item.unit_price || 0),
          Number(item.quantity || 0) * Number(item.unit_price || 0),
        ]);
      });
    });

    if (!orders.length) {
      summaryRows.push(["Belum ada transaksi pada periode ini."]);
      detailRows.push(["Belum ada rincian menu pada periode ini."]);
    }

    const workbook = XLSX.utils.book_new();
    const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
    const detailSheet = XLSX.utils.aoa_to_sheet(detailRows);

    const palette = {
      green: "245C45",
      greenLight: "E8F2EC",
      greenPale: "F4F8F5",
      white: "FFFFFF",
      ink: "24332B",
      muted: "68776E",
      border: "D8E3DC",
      gold: "D9A441",
    };
    const border = {
      top: { style: "thin", color: { rgb: palette.border } },
      bottom: { style: "thin", color: { rgb: palette.border } },
      left: { style: "thin", color: { rgb: palette.border } },
      right: { style: "thin", color: { rgb: palette.border } },
    };
    const styleCell = (sheet, address, style) => {
      if (sheet[address]) sheet[address].s = style;
    };
    const titleStyle = {
      font: { name: "Aptos Display", sz: 18, bold: true, color: { rgb: palette.white } },
      fill: { fgColor: { rgb: palette.green } },
      alignment: { horizontal: "center", vertical: "center" },
    };
    const subtitleStyle = {
      font: { name: "Aptos", sz: 11, bold: true, color: { rgb: palette.green } },
      fill: { fgColor: { rgb: palette.greenLight } },
      alignment: { horizontal: "center", vertical: "center" },
    };
    const headerStyle = {
      font: { name: "Aptos", sz: 10, bold: true, color: { rgb: palette.white } },
      fill: { fgColor: { rgb: palette.green } },
      border,
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
    };
    const bodyStyle = (row, right = false) => ({
      font: { name: "Aptos", sz: 10, color: { rgb: palette.ink } },
      fill: { fgColor: { rgb: row % 2 === 0 ? palette.greenPale : palette.white } },
      border,
      alignment: { vertical: "center", horizontal: right ? "right" : "left" },
    });

    // SHEET 1 — RINGKASAN
    summarySheet["!merges"] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 5 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } },
      { s: { r: 2, c: 0 }, e: { r: 2, c: 5 } },
      { s: { r: 4, c: 0 }, e: { r: 4, c: 5 } },
    ];
    summarySheet["!cols"] = [
      { wch: 23 }, { wch: 21 }, { wch: 27 },
      { wch: 20 }, { wch: 20 }, { wch: 23 },
    ];
    summarySheet["!rows"] = [
      { hpt: 34 }, { hpt: 24 }, { hpt: 23 }, { hpt: 10 },
      { hpt: 24 }, { hpt: 34 }, { hpt: 10 }, { hpt: 32 },
    ];
    styleCell(summarySheet, "A1", titleStyle);
    styleCell(summarySheet, "A2", subtitleStyle);
    styleCell(summarySheet, "A3", {
      font: { name: "Aptos", sz: 9, italic: true, color: { rgb: palette.muted } },
      alignment: { vertical: "center", wrapText: true },
    });
    styleCell(summarySheet, "A5", {
      font: { name: "Aptos", sz: 11, bold: true, color: { rgb: palette.green } },
      fill: { fgColor: { rgb: palette.greenLight } },
      alignment: { vertical: "center" },
    });

    ["A6", "C6", "E6"].forEach((cell) =>
      styleCell(summarySheet, cell, {
        font: { name: "Aptos", sz: 9, bold: true, color: { rgb: palette.green } },
        fill: { fgColor: { rgb: palette.greenPale } },
        border,
        alignment: { vertical: "center", wrapText: true },
      })
    );
    ["B6", "D6", "F6"].forEach((cell) =>
      styleCell(summarySheet, cell, {
        font: { name: "Aptos", sz: 14, bold: true, color: { rgb: palette.green } },
        fill: { fgColor: { rgb: palette.greenLight } },
        border,
        alignment: { horizontal: "center", vertical: "center" },
        numFmt: cell === "F6" ? '"Rp" #,##0' : "#,##0",
      })
    );

    for (let col = 0; col < 6; col++) {
      styleCell(summarySheet, XLSX.utils.encode_cell({ r: 7, c: col }), headerStyle);
    }
    for (let row = 8; row < summaryRows.length; row++) {
      for (let col = 0; col < 6; col++) {
        const cell = XLSX.utils.encode_cell({ r: row, c: col });
        styleCell(summarySheet, cell, {
          ...bodyStyle(row, col >= 4),
          ...(col >= 4 ? { numFmt: '"Rp" #,##0' } : {}),
        });
      }
    }
    summarySheet["!autofilter"] = {
      ref: `A8:F${Math.max(8, summaryRows.length)}`,
    };
    summarySheet["!freeze"] = {
      xSplit: 0, ySplit: 8, topLeftCell: "A9",
      activePane: "bottomLeft", state: "frozen",
    };

    // SHEET 2 — RINCIAN MENU
    detailSheet["!merges"] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 7 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 7 } },
    ];
    detailSheet["!cols"] = [
      { wch: 23 }, { wch: 21 }, { wch: 27 }, { wch: 20 },
      { wch: 30 }, { wch: 12 }, { wch: 20 }, { wch: 20 },
    ];
    detailSheet["!rows"] = [
      { hpt: 34 }, { hpt: 24 }, { hpt: 10 }, { hpt: 32 },
    ];
    styleCell(detailSheet, "A1", titleStyle);
    styleCell(detailSheet, "A2", subtitleStyle);

    for (let col = 0; col < 8; col++) {
      styleCell(detailSheet, XLSX.utils.encode_cell({ r: 3, c: col }), headerStyle);
    }
    for (let row = 4; row < detailRows.length; row++) {
      for (let col = 0; col < 8; col++) {
        const cell = XLSX.utils.encode_cell({ r: row, c: col });
        styleCell(detailSheet, cell, {
          ...bodyStyle(row, col >= 5),
          ...(col === 5 ? { numFmt: "#,##0" } : {}),
          ...(col === 6 || col === 7 ? { numFmt: '"Rp" #,##0' } : {}),
        });
      }
    }
    detailSheet["!autofilter"] = {
      ref: `A4:H${Math.max(4, detailRows.length)}`,
    };
    detailSheet["!freeze"] = {
      xSplit: 0, ySplit: 4, topLeftCell: "A5",
      activePane: "bottomLeft", state: "frozen",
    };

    XLSX.utils.book_append_sheet(workbook, summarySheet, "Ringkasan");
    XLSX.utils.book_append_sheet(workbook, detailSheet, "Rincian Menu");
    XLSX.writeFile(workbook, `Rekap-Kantin-Lestari-${selectedMonth}.xlsx`);
    toast("File Excel dengan format rapi berhasil dibuat.");
  } catch (error) {
    toast(error.message || "Gagal membuat file Excel.", "error");
  } finally {
    if (button) {
      button.disabled = false;
      button.innerHTML = '<i class="bi bi-file-earmark-excel"></i> Download Excel';
    }
  }
}

function dashboardSkeleton() {
  return `<div class="welcome-row"><div><p class="muted mb-1">Ringkasan operasional hari ini</p><h2>Selamat bekerja, ${escapeHtml(
    (state.profile?.name || "").split(" ")[0]
  )} 👋</h2><p class="muted">Pantau pesanan dan aktivitas kantin dalam satu tempat.</p></div><button class="btn btn-primary-green" data-page="create"><i class="bi bi-plus-lg"></i> Input Pesanan</button></div><div class="stats-grid" id="statsGrid"><div class="stat-card skeleton"></div><div class="stat-card skeleton"></div><div class="stat-card skeleton"></div><div class="stat-card skeleton"></div><div class="stat-card skeleton"></div></div><div class="content-card"><div class="section-heading"><div><h3>Pesanan Terbaru</h3><p>Aktivitas pesanan yang baru dicatat</p></div><button class="btn btn-light-outline" data-page="orders">Lihat antrean <i class="bi bi-arrow-right"></i></button></div><div id="recentOrders" class="table-responsive"><div class="loading-line">Memuat data pesanan...</div></div></div>`;
}
function createPage() {
  return `<div class="form-layout"><div class="content-card"><div class="section-heading"><div><h3>Informasi pelanggan</h3><p>Masukkan data sesuai pesanan WhatsApp yang diterima.</p></div><span class="step-chip">01 / 02</span></div><form id="orderForm"><div class="row g-3"><div class="col-md-6"><label class="form-label">Nama pelanggan <b>*</b></label><input class="form-control" name="customer_name" required placeholder="Contoh: Ibu Sari"></div><div class="col-md-6"><label class="form-label">Nomor WhatsApp <b>*</b></label><input class="form-control" name="customer_phone" required inputmode="tel" placeholder="08xxxxxxxxxx"></div><div class="col-md-6"><label class="form-label">Jenis pesanan <b>*</b></label><select class="form-select" name="order_type" id="orderType"><option value="pickup">Ambil sendiri</option><option value="delivery">Delivery</option></select></div><div class="col-md-6" id="addressField" hidden><label class="form-label">Alamat pengantaran <b>*</b></label><input class="form-control" name="delivery_address" placeholder="Alamat lengkap pelanggan"></div><div class="col-12"><label class="form-label">Catatan pesanan</label><textarea class="form-control" name="notes" rows="2" placeholder="Contoh: tidak pedas, sambal dipisah..."></textarea></div></div><div class="divider"></div><div class="section-heading"><div><h3>Detail menu</h3><p>Pilih satu atau beberapa menu beserta jumlahnya.</p></div></div><div id="menuLines" class="menu-lines"><div class="empty-menu">Menu akan dimuat...</div></div><button type="button" class="btn btn-light-outline mt-3" id="addMenuLine"><i class="bi bi-plus-lg"></i> Tambah menu</button><div class="order-total"><span>Estimasi total</span><strong id="orderTotal">Rp0</strong></div><div class="form-actions"><button type="button" class="btn btn-light-outline" id="resetOrder">Reset</button><button class="btn btn-primary-green" type="submit" id="saveOrder"><i class="bi bi-check2-circle"></i> Simpan Pesanan</button></div></form></div><aside class="info-panel"><div class="info-icon"><i class="bi bi-whatsapp"></i></div><h3>Alur pencatatan</h3><p>Pesanan tetap diterima melalui WhatsApp. Setelah itu, masukkan detailnya ke sistem ini agar seluruh tim dapat memantau antrean.</p><ul><li><i class="bi bi-check-circle"></i> Nomor pesanan dibuat otomatis</li><li><i class="bi bi-check-circle"></i> Harga menu tersimpan sebagai snapshot</li><li><i class="bi bi-check-circle"></i> Pesanan langsung masuk antrean</li></ul></aside></div>`;
}
function ordersPage(history) {
  return `<div class="content-card"><div class="section-heading"><div><h3>${
    history ? "Riwayat Pesanan" : "Antrean Aktif"
  }</h3><p>${
    history
      ? "Pesanan yang sudah selesai atau dibatalkan."
      : "Pesanan yang masih dalam proses operasional."
  }</p></div><span class="count-pill" id="ordersCount">— pesanan</span></div><div class="toolbar"><div class="search-box"><i class="bi bi-search"></i><input id="orderSearch" placeholder="Cari nomor pesanan atau nama pelanggan..." value="${escapeHtml(
    state.search
  )}"></div><select class="form-select filter-select" id="statusFilter"><option value="">${
    history ? "Semua status" : "Semua status aktif"
  }</option>${(history
    ? ["completed", "cancelled"]
    : ["waiting", "preparing", "ready", "delivering"]
  )
    .map(
      (s) =>
        `<option value="${s}" ${state.statusFilter === s ? "selected" : ""}>${
          STATUS[s]
        }</option>`
    )
    .join("")}</select>${
    history
      ? `<input type="date" class="form-control date-filter" id="historyDate" value="${state.historyDate}">`
      : ""
  }</div><div id="ordersTable" class="table-responsive"><div class="loading-line">Memuat pesanan...</div></div></div>`;
}
function detailPage() {
  const o = state.selectedOrder;
  if (!o)
    return `<div class="empty-state"><h3>Pesanan tidak ditemukan</h3><button class="btn btn-primary-green" data-page="orders">Kembali ke antrean</button></div>`;
  const items = o.order_items || [];
  const history = o.order_status_history || [];
  return `<button class="back-link" data-page="${
    ["completed", "cancelled"].includes(o.status) ? "history" : "orders"
  }"><i class="bi bi-arrow-left"></i> Kembali</button><div class="detail-grid"><div class="content-card"><div class="section-heading"><div><span class="muted small">NOMOR PESANAN</span><h3 class="order-number">${escapeHtml(
    o.order_number
  )}</h3></div>${statusBadge(
    o.status
  )}</div><div class="detail-section"><h4>Informasi pelanggan</h4><div class="detail-fields"><div><small>Nama pelanggan</small><strong>${escapeHtml(
    o.customer_name
  )}</strong></div><div><small>Nomor WhatsApp</small><strong>${escapeHtml(
    o.customer_phone
  )}</strong></div><div><small>Jenis pesanan</small><strong>${
    o.order_type === "delivery" ? "Delivery" : "Ambil sendiri"
  }</strong></div>${
    o.delivery_address
      ? `<div class="wide"><small>Alamat pengantaran</small><strong>${escapeHtml(
          o.delivery_address
        )}</strong></div>`
      : ""
  }<div><small>Waktu pesanan</small><strong>${dateTime(
    o.created_at
  )}</strong></div><div><small>Dicatat oleh</small><strong>${escapeHtml(
    o.creator?.name || "Pengguna"
  )}</strong></div><div class="wide"><small>Catatan</small><strong>${escapeHtml(
    o.notes || "Tidak ada catatan"
  )}</strong></div></div></div><div class="detail-section"><h4>Daftar menu</h4><div class="item-list">${items
    .map(
      (i) =>
        `<div class="item-row"><div><strong>${escapeHtml(
          i.menu_name
        )}</strong><small>${i.quantity} × ${money(
          i.unit_price
        )}</small></div><strong>${money(
          i.quantity * i.unit_price
        )}</strong></div>`
    )
    .join(
      ""
    )}</div><div class="total-row"><span>Total pesanan</span><strong>${money(
    items.reduce((a, i) => a + i.quantity * i.unit_price, 0)
  )}</strong></div></div>${
    !["completed", "cancelled"].includes(o.status)
      ? `<div class="detail-actions"><label class="form-label">Perbarui status</label><div class="d-flex gap-2"><select class="form-select" id="nextStatus">${nextStatuses(
          o
        )
          .map((s) => `<option value="${s}">${STATUS[s]}</option>`)
          .join(
            ""
          )}</select><button class="btn btn-primary-green" id="updateStatus">Simpan</button></div></div>`
      : ""
  }</div><aside class="content-card"><h3 class="timeline-title">Riwayat status</h3><div class="timeline">${
    history.length
      ? history
          .map(
            (h) =>
              `<div class="timeline-item"><span class="timeline-dot"></span><strong>${
                STATUS[h.new_status] || h.new_status
              }</strong><small>${dateTime(
                h.changed_at
              )}</small><span>oleh ${escapeHtml(
                h.actor?.name || "Pengguna"
              )}</span></div>`
          )
          .join("")
      : '<p class="muted">Belum ada riwayat perubahan.</p>'
  }</div></aside></div>`;
}
function nextStatuses(o) {
  if (o.status === "waiting") return ["preparing", "cancelled"];
  if (o.status === "preparing") return ["ready", "cancelled"];
  if (o.status === "ready")
    return o.order_type === "delivery"
      ? ["delivering", "cancelled"]
      : ["completed", "cancelled"];
  if (o.status === "delivering") return ["completed", "cancelled"];
  return [];
}
function menusPage() {
  return `<div class="content-card"><div class="section-heading"><div><h3>Daftar Menu</h3><p>Kelola menu yang tersedia untuk pencatatan pesanan.</p></div><button class="btn btn-primary-green" id="newMenuBtn"><i class="bi bi-plus-lg"></i> Tambah Menu</button></div><div id="menusTable" class="table-responsive"><div class="loading-line">Memuat daftar menu...</div></div></div>`;
}
function usersPage() {
  return `<div class="content-card"><div class="section-heading"><div><h3>Pengguna Sistem</h3><p>Kelola peran dan status akun pemilik maupun karyawan.</p></div><button class="btn btn-primary-green" id="inviteUserBtn"><i class="bi bi-person-plus"></i> Petunjuk undang akun</button></div><div class="notice-box"><i class="bi bi-info-circle"></i><span>Undangan akun dibuat melalui Supabase Authentication agar kredensial tidak pernah disimpan di browser. Setelah pengguna menerima undangan dan login pertama kali, pemilik dapat mengatur perannya di sini.</span></div><div id="usersTable" class="table-responsive"><div class="loading-line">Memuat pengguna...</div></div></div>`;
}
// function renderLogin() {
//   $(
//     "#app"
//   ).innerHTML = `<div class="login-screen"><div class="login-card"><div class="login-brand"><div class="brand-mark"><img src="/logo-kantin-lestari.webp" alt="Logo Kantin Lestari" class="brand-logo"></div><div><strong>Kantin Lestari</strong><small>Order Management System</small></div></div><div class="login-intro"><span class="eyebrow">SELAMAT DATANG KEMBALI</span><h1>Masuk ke ruang kerja</h1><p>Kelola pesanan kantin dengan lebih mudah dan teratur.</p></div>${
//     !configured
//       ? `<div class="setup-alert"><i class="bi bi-gear"></i><div><strong>Konfigurasi Supabase diperlukan</strong><p>Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY pada file .env sebelum login.</p></div></div>`
//       : ""
//   }<form id="loginForm"><label class="form-label">Email</label><div class="input-icon"><i class="bi bi-envelope"></i><input class="form-control" type="email" name="email" required placeholder="nama@email.com" autocomplete="username"></div><label class="form-label mt-3">Password</label><div class="input-icon"><i class="bi bi-lock"></i><input class="form-control" type="password" name="password" required placeholder="Masukkan password" autocomplete="current-password"></div><div class="login-error" id="loginError"></div><button class="btn btn-primary-green w-100 mt-4" type="submit" ${
//     !configured ? "disabled" : ""
//   }>Masuk <i class="bi bi-arrow-right"></i></button></form><p class="login-foot">Akses terbatas untuk pemilik dan karyawan Kantin Lestari.</p></div><div class="login-decoration"><div class="deco-circle one"></div><div class="deco-circle two"></div><div class="deco-copy"><i class="bi bi-quote"></i><h2>Operasional lebih rapi,<br>pelayanan lebih berarti.</h2><p>Satu ruang kerja untuk seluruh pesanan Kantin Lestari.</p></div></div></div><div id="toastHost" class="toast-host"></div>`;
//   $("#loginForm")?.addEventListener("submit", async (e) => {
//     e.preventDefault();
//     if (!supabase) return;
//     const btn = $('button[type="submit"]', e.currentTarget);
//     btn.disabled = true;
//     btn.innerHTML =
//       '<span class="spinner-border spinner-border-sm"></span> Memeriksa...';
//     const fd = new FormData(e.currentTarget);
//     const { error } = await supabase.auth.signInWithPassword({
//       email: fd.get("email"),
//       password: fd.get("password"),
//     });
//     if (error) {
//       $("#loginError").textContent =
//         "Email atau password tidak sesuai. Silakan coba lagi.";
//       btn.disabled = false;
//       btn.innerHTML = 'Masuk <i class="bi bi-arrow-right"></i>';
//     }
//   });
// }
function bindShell() {
  document
    .querySelectorAll("[data-page]")
    .forEach((b) =>
      b.addEventListener("click", () => navigate(b.dataset.page))
    );
  $("#logoutBtn")?.addEventListener("click", async () => {
    await supabase.auth.signOut();
  });
  $("#menuToggle")?.addEventListener("click", () =>
    $("#sidebar").classList.toggle("open")
  );
  if (state.page === "create") bindOrderForm();
  if (state.page === "orders" || state.page === "history") bindOrderFilters();
  if (state.page === "detail") bindDetail();
  if (state.page === "menus")
    $("#newMenuBtn")?.addEventListener("click", () => showMenuModal());
  if (state.page === "users")
    $("#inviteUserBtn")?.addEventListener("click", () =>
      showInviteInstructions()
    );
  if (state.page === "reports" && isOwner()) {
    $("#reportMonth")?.addEventListener("change", loadReports);
    $("#exportReportBtn")?.addEventListener("click", exportMonthlyReport);
  }
}
function navigate(page) {
  if ((page === "users" || page === "reports") && !isOwner()) return;
  state.page = page;
  state.search = "";
  state.statusFilter = "";
  state.selectedOrder = null;
  render();
  window.scrollTo(0, 0);
}
async function getProfile() {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  console.log("UID LOGIN:", user.id);
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("id", user.id)
    .single();
  if (error || !data || !data.is_active) {
    await supabase.auth.signOut();
    throw new Error(
      "Akun belum memiliki profil aktif. Hubungi pemilik Kantin Lestari."
    );
  }
  return data;
}
async function loadDashboard() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id,status,created_at,order_number,customer_name,order_type,order_items(menu_name,quantity)"
    )
    .gte("created_at", today.toISOString())
    .order("created_at", { ascending: false });
  if (error) return toast(error.message, "error");
  const orders = data || [];
  const stats = [
    {
      label: "Total pesanan",
      value: orders.length,
      icon: "receipt",
      tone: "green",
    },
    {
      label: "Menunggu",
      value: orders.filter((o) => o.status === "waiting").length,
      icon: "hourglass-split",
      tone: "amber",
    },
    {
      label: "Diproses",
      value: orders.filter((o) => o.status === "preparing").length,
      icon: "fire",
      tone: "blue",
    },
    {
      label: "Siap",
      value: orders.filter((o) => o.status === "ready").length,
      icon: "check2-circle",
      tone: "purple",
    },
    {
      label: "Selesai",
      value: orders.filter((o) => o.status === "completed").length,
      icon: "check-circle",
      tone: "gray",
    },
  ];
  $("#statsGrid").innerHTML = stats
    .map(
      (s) =>
        `<div class="stat-card"><div class="stat-top"><span>${s.label}</span><span class="stat-icon ${s.tone}"><i class="bi bi-${s.icon}"></i></span></div><strong>${s.value}</strong><small>Hari ini</small></div>`
    )
    .join("");
  $("#recentOrders").innerHTML = orders.length
    ? `<table class="table data-table"><thead><tr><th>Pesanan</th><th>Pelanggan</th><th>Waktu</th><th>Status</th><th></th></tr></thead><tbody>${orders
        .slice(0, 6)
        .map(
          (o) =>
            `<tr><td><strong>${escapeHtml(
              o.order_number
            )}</strong></td><td>${escapeHtml(
              o.customer_name
            )}</td><td>${dateTime(o.created_at)}</td><td>${statusBadge(
              o.status
            )}</td><td><button class="table-action" data-open-order="${
              o.id
            }"><i class="bi bi-chevron-right"></i></button></td></tr>`
        )
        .join("")}</tbody></table>`
    : emptyTable("Belum ada pesanan hari ini.");
  document
    .querySelectorAll("[data-open-order]")
    .forEach((b) =>
      b.addEventListener("click", () => openOrder(b.dataset.openOrder))
    );
}
async function loadOrders() {
  const history = state.page === "history";
  let q = supabase
    .from("orders")
    .select(
      "id,order_number,customer_name,order_type,status,created_at,creator:users!orders_created_by_fkey(name),order_items(menu_name,quantity)"
    )
    .order("created_at", { ascending: false })
    .limit(200);
  q = history
    ? q.in("status", ["completed", "cancelled"])
    : q.not("status", "in", "(completed,cancelled)");
  if (state.statusFilter) q = q.eq("status", state.statusFilter);
  if (state.search)
    q = q.or(
      `order_number.ilike.%${state.search.replace(
        /[%_,]/g,
        ""
      )}%,customer_name.ilike.%${state.search.replace(/[%_,]/g, "")}%`
    );
  if (history && state.historyDate) {
    const d = new Date(state.historyDate + "T00:00:00");
    const next = new Date(d);
    next.setDate(next.getDate() + 1);
    q = q
      .gte("created_at", d.toISOString())
      .lt("created_at", next.toISOString());
  }
  const { data, error } = await q;
  if (error) {
    $("#ordersTable").innerHTML = `<p class="text-danger p-3">${escapeHtml(
      error.message
    )}</p>`;
    return;
  }
  state.orders = data || [];
  $("#ordersCount").textContent = `${state.orders.length} pesanan`;
  $("#ordersTable").innerHTML = state.orders.length
    ? `<table class="table data-table"><thead><tr><th>Nomor</th><th>Pelanggan</th><th>Menu</th><th>Jenis</th><th>Waktu masuk</th><th>Status</th><th></th></tr></thead><tbody>${state.orders
        .map(
          (o) =>
            `<tr><td><strong>${escapeHtml(
              o.order_number
            )}</strong></td><td>${escapeHtml(o.customer_name)}</td><td>${(
              o.order_items || []
            )
              .map((i) => `${escapeHtml(i.menu_name)} ×${i.quantity}`)
              .join(", ")}</td><td><span class="type-label"><i class="bi bi-${
              o.order_type === "delivery" ? "bicycle" : "bag"
            }"></i> ${
              o.order_type === "delivery" ? "Delivery" : "Pickup"
            }</span></td><td>${dateTime(o.created_at)}</td><td>${statusBadge(
              o.status
            )}</td><td><button class="table-action" data-open-order="${
              o.id
            }"><i class="bi bi-chevron-right"></i></button></td></tr>`
        )
        .join("")}</tbody></table>`
    : emptyTable(
        history
          ? "Belum ada riwayat pesanan."
          : "Tidak ada pesanan aktif saat ini."
      );
  document
    .querySelectorAll("[data-open-order]")
    .forEach((b) =>
      b.addEventListener("click", () => openOrder(b.dataset.openOrder))
    );
}
function bindOrderFilters() {
  $("#orderSearch")?.addEventListener(
    "input",
    debounce((e) => {
      state.search = e.target.value.trim();
      loadOrders();
    }, 350)
  );
  $("#statusFilter")?.addEventListener("change", (e) => {
    state.statusFilter = e.target.value;
    loadOrders();
  });
  $("#historyDate")?.addEventListener("change", (e) => {
    state.historyDate = e.target.value;
    loadOrders();
  });
}
function debounce(fn, ms) {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
}
async function openOrder(id) {
  const { data, error } = await supabase
    .from("orders")
    .select(
      "*,order_items(*),order_status_history(*,actor:users!order_status_history_changed_by_fkey(name)),creator:users!orders_created_by_fkey(name)"
    )
    .eq("id", id)
    .single();
  if (error) return toast(error.message, "error");
  state.selectedOrder = data;
  state.page = "detail";
  render();
}
function bindDetail() {
  $("#updateStatus")?.addEventListener("click", async () => {
    const status = $("#nextStatus").value;
    const btn = $("#updateStatus");
    btn.disabled = true;
    const { error } = await supabase.rpc("update_order_status", {
      p_order_id: state.selectedOrder.id,
      p_new_status: status,
    });
    if (error) {
      toast(error.message, "error");
      btn.disabled = false;
      return;
    }
    toast("Status pesanan berhasil diperbarui.");
    await openOrder(state.selectedOrder.id);
  });
}
async function loadMenus() {
  const { data, error } = await supabase
    .from("menus")
    .select("*")
    .order("menu_name");
  if (error) return toast(error.message, "error");
  state.menus = data || [];
  $("#menusTable").innerHTML = state.menus.length
    ? `<table class="table data-table"><thead><tr><th>Nama menu</th><th>Harga</th><th>Ketersediaan</th><th>Dibuat</th><th></th></tr></thead><tbody>${state.menus
        .map(
          (m) =>
            `<tr><td><strong>${escapeHtml(
              m.menu_name
            )}</strong></td><td>${money(
              m.price
            )}</td><td><span class="status-badge ${
              m.is_available ? "success" : "secondary"
            }">${
              m.is_available ? "Tersedia" : "Tidak tersedia"
            }</span></td><td>${dateOnly(
              m.created_at
            )}</td><td><button class="table-action edit-menu" data-id="${
              m.id
            }" title="Ubah"><i class="bi bi-pencil"></i></button><button class="table-action toggle-menu" data-id="${
              m.id
            }" data-value="${
              m.is_available
            }" title="Ubah ketersediaan"><i class="bi bi-power"></i></button></td></tr>`
        )
        .join("")}</tbody></table>`
    : emptyTable("Belum ada menu. Tambahkan menu pertama Kantin Lestari.");
  document
    .querySelectorAll(".edit-menu")
    .forEach((b) =>
      b.addEventListener("click", () =>
        showMenuModal(state.menus.find((m) => m.id === b.dataset.id))
      )
    );
  document
    .querySelectorAll(".toggle-menu")
    .forEach((b) =>
      b.addEventListener("click", () =>
        toggleMenu(b.dataset.id, b.dataset.value === "true")
      )
    );
}
async function toggleMenu(id, available) {
  const { error } = await supabase
    .from("menus")
    .update({ is_available: !available })
    .eq("id", id);
  if (error) return toast(error.message, "error");
  toast("Ketersediaan menu diperbarui.");
  loadMenus();
}
function showMenuModal(menu = null) {
  const host = $("#modalHost");
  host.classList.add("show");
  host.innerHTML = `<div class="modal-card"><div class="modal-head"><h3>${
    menu ? "Ubah Menu" : "Tambah Menu"
  }</h3><button class="icon-button" id="closeModal"><i class="bi bi-x-lg"></i></button></div><form id="menuForm"><label class="form-label">Nama menu</label><input class="form-control" name="menu_name" required maxlength="100" value="${escapeHtml(
    menu?.menu_name || ""
  )}"><label class="form-label mt-3">Harga (Rp)</label><input class="form-control" type="number" name="price" min="0" step="500" required value="${
    menu?.price ?? ""
  }"><div class="form-check mt-3"><input class="form-check-input" type="checkbox" name="is_available" id="menuAvailable" ${
    menu?.is_available !== false ? "checked" : ""
  }><label class="form-check-label" for="menuAvailable">Menu tersedia</label></div><div class="form-actions"><button type="button" class="btn btn-light-outline" id="cancelModal">Batal</button><button class="btn btn-primary-green">Simpan Menu</button></div></form></div>`;
  const close = () => {
    host.classList.remove("show");
    host.innerHTML = "";
  };
  $("#closeModal").onclick = close;
  $("#cancelModal").onclick = close;
  $("#menuForm").onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const payload = {
      menu_name: f.get("menu_name").trim(),
      price: Number(f.get("price")),
      is_available: f.get("is_available") === "on",
    };
    const result = menu
      ? await supabase.from("menus").update(payload).eq("id", menu.id)
      : await supabase.from("menus").insert(payload);
    if (result.error) return toast(result.error.message, "error");
    close();
    toast("Menu berhasil disimpan.");
    loadMenus();
  };
}
async function loadUsers() {
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .order("created_at");
  if (error) return toast(error.message, "error");
  state.users = data || [];
  $("#usersTable").innerHTML = state.users.length
    ? `<table class="table data-table"><thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Status akun</th><th>Aksi</th></tr></thead><tbody>${state.users
        .map(
          (u) =>
            `<tr><td><strong>${escapeHtml(
              u.name || "Belum diatur"
            )}</strong></td><td>${escapeHtml(
              u.email
            )}</td><td><select class="form-select role-select" data-id="${
              u.id
            }" ${
              u.id === state.profile.id ? "disabled" : ""
            }><option value="employee" ${
              u.role === "employee" ? "selected" : ""
            }>Karyawan</option><option value="owner" ${
              u.role === "owner" ? "selected" : ""
            }>Pemilik</option></select></td><td><span class="status-badge ${
              u.is_active ? "success" : "secondary"
            }">${
              u.is_active ? "Aktif" : "Nonaktif"
            }</span></td><td><button class="btn btn-sm ${
              u.is_active ? "btn-outline-danger" : "btn-outline-success"
            } user-toggle" data-id="${u.id}" data-active="${u.is_active}" ${
              u.id === state.profile.id ? "disabled" : ""
            }>${u.is_active ? "Nonaktifkan" : "Aktifkan"}</button></td></tr>`
        )
        .join("")}</tbody></table>`
    : emptyTable("Belum ada pengguna.");
  document.querySelectorAll(".role-select").forEach((s) =>
    s.addEventListener("change", async () => {
      const { error } = await supabase
        .from("users")
        .update({ role: s.value })
        .eq("id", s.dataset.id);
      if (error) {
        toast(error.message, "error");
        return loadUsers();
      }
      toast("Peran pengguna diperbarui.");
    })
  );
  document.querySelectorAll(".user-toggle").forEach((b) =>
    b.addEventListener("click", async () => {
      const { error } = await supabase
        .from("users")
        .update({ is_active: b.dataset.active !== "true" })
        .eq("id", b.dataset.id);
      if (error) return toast(error.message, "error");
      toast("Status akun diperbarui.");
      loadUsers();
    })
  );
}
function showInviteInstructions() {
  const host = $("#modalHost");
  host.classList.add("show");
  host.innerHTML = `<div class="modal-card"><div class="modal-head"><h3>Undang karyawan</h3><button class="icon-button" id="closeModal"><i class="bi bi-x-lg"></i></button></div><p class="muted">Untuk menjaga keamanan, undangan akun dilakukan melalui Supabase Dashboard.</p><ol class="instruction-list"><li>Buka <strong>Supabase Dashboard → Authentication → Users</strong>.</li><li>Pilih <strong>Invite user</strong>, lalu masukkan email karyawan.</li><li>Setelah karyawan menerima undangan dan login pertama kali, profilnya muncul di daftar pengguna.</li><li>Atur peran dan status akun melalui halaman ini.</li></ol><div class="form-actions"><button class="btn btn-primary-green" id="closeModal2">Mengerti</button></div></div>`;
  const close = () => {
    host.classList.remove("show");
    host.innerHTML = "";
  };
  $("#closeModal").onclick = close;
  $("#closeModal2").onclick = close;
}
async function loadMenuOptions() {
  const { data, error } = await supabase
    .from("menus")
    .select("id,menu_name,price")
    .eq("is_available", true)
    .order("menu_name");
  if (error) return toast(error.message, "error");
  state.menus = data || [];
  if (!state.menus.length) {
    $("#menuLines").innerHTML =
      '<div class="empty-menu">Belum ada menu aktif. Tambahkan menu terlebih dahulu di Manajemen Menu.</div>';
    return;
  }
  addMenuLine();
}
function addMenuLine() {
  const host = $("#menuLines");
  if (!state.menus.length) return;
  const row = document.createElement("div");
  row.className = "menu-line";
  row.innerHTML = `<div class="menu-select-wrap"><select class="form-select menu-choice"><option value="">Pilih menu</option>${state.menus
    .map(
      (m) =>
        `<option value="${m.id}" data-price="${m.price}">${escapeHtml(
          m.menu_name
        )} — ${money(m.price)}</option>`
    )
    .join(
      ""
    )}</select></div><div class="quantity-control"><button type="button" class="qty-minus">−</button><input type="number" class="qty-input" min="1" value="1"><button type="button" class="qty-plus">+</button></div><strong class="line-price">Rp0</strong><button type="button" class="remove-line" title="Hapus"><i class="bi bi-trash3"></i></button>`;
  host.append(row);
  row
    .querySelectorAll("select,input")
    .forEach((el) => el.addEventListener("change", updateTotal));
  row.querySelector(".qty-minus").onclick = () => {
    const i = row.querySelector(".qty-input");
    i.value = Math.max(1, Number(i.value) - 1);
    updateTotal();
  };
  row.querySelector(".qty-plus").onclick = () => {
    const i = row.querySelector(".qty-input");
    i.value = Number(i.value) + 1;
    updateTotal();
  };
  row.querySelector(".remove-line").onclick = () => {
    row.remove();
    updateTotal();
  };
  updateTotal();
}
function updateTotal() {
  let total = 0;
  document.querySelectorAll(".menu-line").forEach((row) => {
    const select = row.querySelector(".menu-choice");
    const opt = select.selectedOptions[0];
    const price = Number(opt?.dataset.price || 0);
    const qty = Math.max(1, Number(row.querySelector(".qty-input").value || 1));
    const line = price * qty;
    total += line;
    row.querySelector(".line-price").textContent = money(line);
  });
  $("#orderTotal").textContent = money(total);
}
function bindOrderForm() {
  $("#addMenuLine").onclick = addMenuLine;
  $("#orderType").onchange = (e) => {
    $("#addressField").hidden = e.target.value !== "delivery";
  };
  $("#resetOrder").onclick = () => {
    if (confirm("Kosongkan seluruh formulir pesanan?")) {
      $("#orderForm").reset();
      $("#menuLines").innerHTML = "";
      addMenuLine();
      updateTotal();
      $("#addressField").hidden = true;
    }
  };
  $("#orderForm").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const lines = [...document.querySelectorAll(".menu-line")]
      .map((row) => ({
        menu_id: row.querySelector(".menu-choice").value,
        quantity: Number(row.querySelector(".qty-input").value),
      }))
      .filter((x) => x.menu_id && x.quantity > 0);
    if (!lines.length) return toast("Pilih minimal satu menu.", "error");
    if (
      fd.get("order_type") === "delivery" &&
      !String(fd.get("delivery_address") || "").trim()
    )
      return toast("Alamat delivery wajib diisi.", "error");
    const btn = $("#saveOrder");
    btn.disabled = true;
    btn.innerHTML =
      '<span class="spinner-border spinner-border-sm"></span> Menyimpan...';
    const { data, error } = await supabase.rpc("create_order", {
      p_customer_name: String(fd.get("customer_name")).trim(),
      p_customer_phone: String(fd.get("customer_phone")).trim(),
      p_order_type: fd.get("order_type"),
      p_delivery_address:
        String(fd.get("delivery_address") || "").trim() || null,
      p_notes: String(fd.get("notes") || "").trim() || null,
      p_items: lines,
    });
    btn.disabled = false;
    btn.innerHTML = '<i class="bi bi-check2-circle"></i> Simpan Pesanan';
    if (error) return toast(error.message, "error");
    toast(`Pesanan ${data?.order_number || ""} berhasil disimpan.`);
    form.reset();
    $("#menuLines").innerHTML = "";
    addMenuLine();
    $("#addressField").hidden = true;
  };
}
function emptyTable(message) {
  return `<div class="empty-state compact"><i class="bi bi-inbox"></i><strong>${message}</strong></div>`;
}

async function start() {
  if (!configured) {
    renderLogin();
    return;
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  state.session = session;

  if (session) {
    try {
      state.profile = await getProfile();
      render();
      subscribeRealtime();
    } catch (e) {
      renderLogin();
      toast(e.message, "error");
    }
  } else {
    renderLogin();
  }

  supabase.auth.onAuthStateChange(async (event, session) => {
    if (event === "PASSWORD_RECOVERY") {
      state.session = session;
      state.authMode = "reset";
      renderLogin();
      return;
    }

    state.session = session;

    if (session) {
      try {
        state.profile = await getProfile();
        render();
        subscribeRealtime();
      } catch (e) {
        renderLogin();
        toast(e.message, "error");
      }
    } else {
      if (state.realtime) {
        supabase.removeChannel(state.realtime);
        state.realtime = null;
      }

      state.profile = null;
      state.authMode = "login";
      renderLogin();
    }
  });
}

function subscribeRealtime() {
  if (state.realtime) supabase.removeChannel(state.realtime);
  state.realtime = supabase
    .channel("kantin-operational-updates")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "orders" },
      () => {
        if (state.page === "dashboard") loadDashboard();
        if (state.page === "orders" || state.page === "history") loadOrders();
        if (state.page === "reports" && isOwner()) loadReports();
      }
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "order_items" },
      () => {
        if (state.page === "dashboard") loadDashboard();
        if (state.page === "orders" || state.page === "history") loadOrders();
        if (state.page === "reports" && isOwner()) loadReports();
      }
    )
    .subscribe();
}
start();
