/* ============================================================
   DUOFINANZAS — app.js (Bauhaus Financial PWA for Stefani & Maria)
   ============================================================ */

'use strict';

// ===== INITIAL SYSTEM CONSTANTS =====
const SCHEMA_VERSION = 5.0;
const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const SHORT_MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

// Default Empty State Setup
const DEFAULT_STATE = {
  version: SCHEMA_VERSION,
  profiles: {
    A: { alias: "Stefani", photo: "" },
    B: { alias: "Maria", photo: "" }
  },
  settings: {
    viewMode: "campus", // "campus" or "personal"
    activeUser: "A"
  },
  splitRatio: 50,
  bcvRate: 46.50,
  wallets: {
    Zelle: 750.00,
    Efectivo: 190.00,
    VES: 0.00
  },
  zelleSubFunds: {
    casa: 670.00,
    camioneta: 0.00,
    mauricio: 80.00,
    disponibleStefani: 0.00,
    disponibleMaria: 0.00
  },
  walletLogs: [
    { id: "log-1", wallet: "Zelle", type: "in", amount: 670.00, title: "Fondo Casa inicial", date: daysAgo(5), registeredBy: "A", budgetType: "Fondo Casa" },
    { id: "log-2", wallet: "Zelle", type: "in", amount: 80.00, title: "Ahorro Mauricio inicial", date: daysAgo(5), registeredBy: "A", budgetType: "Ahorro Mauricio" },
    { id: "log-3", wallet: "Efectivo", type: "in", amount: 190.00, title: "Fondo Efectivo inicial", date: daysAgo(5), registeredBy: "A", budgetType: "Aporte General" }
  ],
  clients: [
    { id: "cli-1", name: "Vladimir", startDate: daysAgo(25), billingDay: 5, fee: 200.00, initialQuote: 0, payments: [] },
    { id: "cli-2", name: "Max", startDate: daysAgo(20), billingDay: 15, fee: 300.00, initialQuote: 0, payments: [] },
    { id: "cli-3", name: "Angie", startDate: daysAgo(15), billingDay: 20, fee: 350.00, initialQuote: 0, payments: [] }
  ],
  reservations: [],
  planner: [
    { id: "plan-1", title: "Salida fin de semana", amount: 30.00, type: "gasto", status: "pendiente" },
    { id: "plan-2", title: "Ahorro extra Camioneta", amount: 50.00, type: "ahorro", status: "pendiente" }
  ],
  budget: {
    income: 850.00,
    fixedSalidas: 50.00,
    fixedAds: 40.00,
    fixedAi: 20.00,
    limits: {
      salidas: 50.00,
      ads: 40.00,
      antigravity: 20.00,
      camioneta: 200.00,
      personalStefani: 50.00,
      personalMaria: 50.00,
      fondoCasa: 550.00
    }
  },
  journal: {
    [daysAgo(0)]: { mood: "happy", note: "¡Hoy planificamos el nuevo presupuesto y nos quedó genial. Kreika va creciendo!", photo: "" },
    [daysAgo(1)]: { mood: "excited", note: "Cena rica de celebración. ¡Ahorramos en salidas esta semana!", photo: "" }
  }
};

// Global App State Reference
let state = {};

// Active Filter States
let currentDetailClientId = null;
let currentDetailWallet = null;
let calendarCurrentYear = new Date().getFullYear();
let calendarCurrentMonth = new Date().getMonth();
let selectedJournalDate = today();

// ===== SYSTEM UTILITY FUNCTIONS =====
function q(selector) { return document.getElementById(selector); }
function setEl(id, val) { const el = q(id); if (el) el.textContent = val; }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function today() { return new Date().toISOString().slice(0, 10); }

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

function fmtMoney(usdAmount) {
  return '$' + parseFloat(usdAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtBs(vesAmount) {
  return 'Bs ' + parseFloat(vesAmount || 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function safeCreateIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    try {
      window.lucide.createIcons();
    } catch (e) {
      console.error("Lucide failed to create icons", e);
    }
  }
}

function showToast(message, type = 'info') {
  const container = q('toast-container');
  if (!container) return;
  const t = document.createElement('div');
  t.className = `toast toast-${type}`;
  t.innerHTML = `<i data-lucide="${type === 'success' ? 'check-circle' : type === 'error' ? 'alert-triangle' : 'info'}"></i> <span>${message}</span>`;
  container.appendChild(t);
  safeCreateIcons();
  setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 3800);
}

function syncZelleBalance() {
  if (!state.zelleSubFunds) {
    state.zelleSubFunds = { casa: 0, camioneta: 0, mauricio: 0, disponibleStefani: 0, disponibleMaria: 0 };
  }
  state.wallets.Zelle = 
    parseFloat(state.zelleSubFunds.casa || 0) + 
    parseFloat(state.zelleSubFunds.camioneta || 0) + 
    parseFloat(state.zelleSubFunds.mauricio || 0) + 
    parseFloat(state.zelleSubFunds.disponibleStefani || 0) + 
    parseFloat(state.zelleSubFunds.disponibleMaria || 0);
}

function getBlockedAmount(walletName) {
  if (!state.reservations) return 0;
  return state.reservations
    .filter(r => r.wallet === walletName)
    .reduce((sum, r) => sum + parseFloat(r.amount || 0), 0);
}

function getWalletAvailable(walletName) {
  return (state.wallets[walletName] || 0) - getBlockedAmount(walletName);
}

// ===== STATE MANAGEMENT =====
function loadState() {
  try {
    const raw = localStorage.getItem('duofinanzas_state');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.version === SCHEMA_VERSION) {
        state = parsed;
        if (state.splitRatio === undefined) {
          state.splitRatio = 50;
        }
        if (!state.planner) {
          state.planner = JSON.parse(JSON.stringify(DEFAULT_STATE.planner));
        }
        if (state.budget.fixedSalidas === undefined) {
          state.budget.fixedSalidas = 50.00;
          state.budget.fixedAds = 40.00;
          state.budget.fixedAi = 20.00;
        }
        if (!state.budget.limits) {
          state.budget.limits = JSON.parse(JSON.stringify(DEFAULT_STATE.budget.limits));
        }
        if (!state.savingsGoals) {
          state.savingsGoals = [
            { id: "goal-car", title: "Ahorro Camioneta (Stefani)", emoji: "🛻", current: 0.00, target: 1000.00, deadline: "Dic 2026", isCamioneta: true }
          ];
        }
        syncZelleBalance();
        return;
      }
    }
  } catch(e) {
    console.error("Error loading state", e);
  }
  state = JSON.parse(JSON.stringify(DEFAULT_STATE)); // Deep clone
  state.savingsGoals = [
    { id: "goal-car", title: "Ahorro Camioneta (Stefani)", emoji: "🛻", current: 0.00, target: 1000.00, deadline: "Dic 2026", isCamioneta: true }
  ];
  syncZelleBalance();
}

function saveState() {
  try {
    syncZelleBalance();
    localStorage.setItem('duofinanzas_state', JSON.stringify(state));
  } catch(e) {
    showToast("Error guardando datos", "error");
  }
}

// Global reset helper
function resetAppConfirm() {
  if (confirm("¿Estás segura de que deseas restablecer TODOS los datos financieros de la app? Esto borrará clientes, ahorros y diario.")) {
    state = JSON.parse(JSON.stringify(DEFAULT_STATE));
    saveState();
    location.reload();
  }
}

// ===== BCV RATE SERVICES =====
async function fetchBcvRate() {
  // Try dynamic live lookup endpoints
  try {
    const response = await fetch('https://ve.descubran.com/api/tasa/dolar');
    if (response.ok) {
      const data = await response.json();
      if (data && data.bcv) {
        state.bcvRate = parseFloat(data.bcv);
        saveState();
        updateBcvDisplay();
        return;
      }
    }
  } catch(e) {}

  try {
    const response = await fetch('https://pydolarvenezuela-api.vercel.app/api/v1/dollar?page=bcv');
    if (response.ok) {
      const data = await response.json();
      if (data && data.monitors && data.monitors.bcv) {
        state.bcvRate = parseFloat(data.monitors.bcv.price);
        saveState();
        updateBcvDisplay();
        return;
      }
    }
  } catch (e) {}

  // Local fallback display if offline or API rates are not reachable
  updateBcvDisplay();
}

function updateBcvDisplay() {
  q('bcv-rate-val').textContent = state.bcvRate.toFixed(2);
  const vesUsdEquivalent = state.wallets.VES / state.bcvRate;
  q('large-balance-ves-usd').textContent = `Equivale a ${fmtMoney(vesUsdEquivalent)} (Tasa BCV)`;
}

function changeBcvRate() {
  const newRate = prompt("Editar tasa BCV de Bolívares manualmente:", state.bcvRate);
  if (newRate && !isNaN(newRate)) {
    state.bcvRate = parseFloat(newRate);
    saveState();
    updateBcvDisplay();
    renderAll();
    showToast("Tasa BCV actualizada", "success");
  }
}

// ===== ROUTING & VIEW CONTROLLER =====
function showSection(sectionId) {
  document.querySelectorAll('.section').forEach(sec => sec.classList.remove('active'));
  q(`section-${sectionId}`).classList.add('active');

  document.querySelectorAll('.bnav-item').forEach(item => item.classList.remove('active'));
  const navBtn = q(`bnav-${sectionId}`);
  if (navBtn) navBtn.classList.add('active');

  // Trigger specific views
  if (sectionId === 'dashboard') renderDashboard();
  if (sectionId === 'wallet') renderWallets();
  if (sectionId === 'clientes') renderClients();
  if (sectionId === 'presupuesto') renderBudgetAndGoals();
  if (sectionId === 'diario') renderCalendar();

  // Scroll to top
  q('main-scroll').scrollTop = 0;
}

// ===== DIALOG WINDOWS CLOSING/OPENING =====
function openSheet(id) {
  q(id).classList.add('open');
}

function closeSheet(id) {
  q(id).classList.remove('open');
}

function closeSheetOnBg(event, id) {
  if (event.target === q(id)) {
    closeSheet(id);
  }
}

// ===== RENDER SVGs (BAUHAUS EMOTIONAL STATUS STYLES) =====
function getMoodFaceSvg(mood) {
  let color = "var(--green)";
  let eyes = '<circle cx="35" cy="40" r="5" fill="var(--bg)"/> <circle cx="65" cy="40" r="5" fill="var(--bg)"/>';
  let mouth = '<path d="M 30 60 Q 50 82 70 60" fill="none" stroke="var(--bg)" stroke-width="5" stroke-linecap="round"/>';

  if (mood === 'excited') {
    color = "var(--a)";
    mouth = '<circle cx="50" cy="65" r="10" fill="var(--bg)"/>';
  } else if (mood === 'sad') {
    color = "var(--b)";
    mouth = '<path d="M 32 72 Q 50 56 68 72" fill="none" stroke="var(--bg)" stroke-width="5" stroke-linecap="round"/>';
  } else if (mood === 'dizzy') {
    color = "var(--purple)";
    eyes = `
      <path d="M 28 35 L 38 45 M 38 35 L 28 45" stroke="var(--bg)" stroke-width="5" stroke-linecap="round"/>
      <path d="M 62 35 L 72 45 M 72 35 L 62 45" stroke="var(--bg)" stroke-width="5" stroke-linecap="round"/>
    `;
    mouth = '<path d="M 32 64 Q 41 55 50 64 T 68 64" fill="none" stroke="var(--bg)" stroke-width="4.5" stroke-linecap="round"/>';
  } else if (mood === 'confused') {
    color = "var(--amber)";
    eyes = '<line x1="30" y1="40" x2="42" y2="40" stroke="var(--bg)" stroke-width="5" stroke-linecap="round"/> <line x1="58" y1="40" x2="70" y2="40" stroke="var(--bg)" stroke-width="5" stroke-linecap="round"/>';
    mouth = '<line x1="35" y1="65" x2="65" y2="62" stroke="var(--bg)" stroke-width="55" stroke-linecap="round"/>';
    mouth = '<path d="M 35 65 L 65 65" fill="none" stroke="var(--bg)" stroke-width="5" stroke-linecap="round"/>';
  }

  return `
    <svg viewBox="0 0 100 100" width="44" height="44">
      <circle cx="50" cy="50" r="46" fill="${color}" stroke="var(--border)" stroke-width="3"/>
      ${eyes}
      ${mouth}
    </svg>
  `;
}

// ===== CORE RENDER DASHBOARD =====
function renderDashboard() {
  const sumZelle = state.wallets.Zelle;
  const sumCash = state.wallets.Efectivo;
  const sumVesUsd = state.wallets.VES / state.bcvRate;
  const totalBalanceUsd = sumZelle + sumCash + sumVesUsd;

  const blockedZelle = getBlockedAmount('Zelle');
  const blockedCash = getBlockedAmount('Efectivo');
  const blockedVes = getBlockedAmount('VES');
  const totalBlockedUsd = blockedZelle + blockedCash + blockedVes;
  const availableBalanceUsd = totalBalanceUsd - totalBlockedUsd;

  setEl('campus-total-balance', fmtMoney(totalBalanceUsd));
  setEl('campus-available-balance', fmtMoney(availableBalanceUsd));
  setEl('mini-balance-zelle', fmtMoney(sumZelle));
  setEl('mini-balance-cash', fmtMoney(sumCash));
  setEl('mini-balance-ves', fmtBs(state.wallets.VES));

  // Determine financial mood face based on client debts and overall wallets
  updateCampusMood();

  // Render recent activity logs on Campus page
  renderRecentLogs();

  // Update navbar profiles
  updateProfileDisplays();

  // Render alerts
  renderKreikaAlerts();
}

function updateCampusMood() {
  let redAlerts = false;
  let yellowAlerts = false;

  state.clients.forEach(c => {
    const status = getClientBillStatus(c);
    if (status === 'red') redAlerts = true;
    if (status === 'yellow') yellowAlerts = true;
  });

  const faceEl = q('campus-emotion-face');
  const titleEl = q('campus-emotion-title');
  const descEl = q('campus-emotion-desc');

  if (redAlerts) {
    faceEl.innerHTML = getMoodFaceSvg('dizzy');
    titleEl.textContent = "Alerta de cobros 🚨";
    descEl.textContent = "Hay cobros de Kreika muy retrasados. Es momento de escribirles.";
  } else if (yellowAlerts) {
    faceEl.innerHTML = getMoodFaceSvg('confused');
    titleEl.textContent = "Facturación pendiente";
    descEl.textContent = "Hay clientes que tienen mensualidades pendientes esta semana.";
  } else {
    faceEl.innerHTML = getMoodFaceSvg('happy');
    titleEl.textContent = "¡Todo marcha increíble! 🌟";
    descEl.textContent = `${state.profiles.A.alias} & ${state.profiles.B.alias}: Cuentas de Kreika sanas y balances estables.`;
  }
}

function renderRecentLogs() {
  const container = q('campus-recent-withdrawals');
  if (!container) return;

  const sortedLogs = [...state.walletLogs]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  if (sortedLogs.length === 0) {
    container.innerHTML = `<div class="empty-state"><p>Sin movimientos recientes</p></div>`;
    return;
  }

  container.innerHTML = sortedLogs.map(log => {
    const isWithdrawal = log.type === 'out';
    const amountStr = log.wallet === 'VES' && isWithdrawal 
      ? `- ${fmtBs(log.amount * state.bcvRate)}` // Display Bs exact
      : `${isWithdrawal ? '-' : '+'} ${fmtMoney(log.amount)}`;

    const styleColor = isWithdrawal ? 'var(--a)' : 'var(--green)';
    const walletIconClass = log.wallet === 'Zelle' ? 'zelle-bg' : log.wallet === 'Efectivo' ? 'cash-bg' : 'ves-bg';
    const registeredName = log.registeredBy === 'Shared' 
      ? "Fondo Casa 🏡" 
      : (state.profiles[log.registeredBy]?.alias || "Usuario");
    
    // Receipt button trigger
    const receiptBtn = log.receiptPhoto 
      ? `<span class="receipt-indicator-btn" onclick="viewReceiptImage('${log.id}')">Ver Comprobante</span>`
      : '';

    return `
      <div class="tx-item">
        <div class="tx-icon ${walletIconClass}">
          <i data-lucide="${log.wallet === 'Zelle' ? 'zap' : log.wallet === 'Efectivo' ? 'banknote' : 'coins'}"></i>
        </div>
        <div class="tx-info">
          <div class="tx-desc">${log.title}</div>
          <div class="tx-meta">
            ${log.wallet} · ${registeredName} · ${log.date}
          </div>
          ${receiptBtn}
        </div>
        <div class="tx-right">
          <div class="tx-amount" style="color: ${styleColor}">${amountStr}</div>
          <div class="tx-paid">${log.budgetType}</div>
        </div>
      </div>
    `;
  }).join('');
  lucide.createIcons();
}

function renderKreikaAlerts() {
  const container = q('kreika-alerts-container');
  const wrapper = q('kreika-alerts-block');
  
  if (!container || !wrapper) return;

  const urgentAlerts = [];
  state.clients.forEach(c => {
    const status = getClientBillStatus(c);
    if (status === 'red') {
      urgentAlerts.push(`⚠️ El cliente <strong>${c.name}</strong> está bastante retrasado en su pago.`);
    } else if (status === 'yellow') {
      urgentAlerts.push(`📅 Cobro aproximándose para <strong>${c.name}</strong>.`);
    }
  });

  if (urgentAlerts.length > 0) {
    wrapper.style.display = 'block';
    container.innerHTML = urgentAlerts.map(msg => `
      <div class="k-alert-card">
        <i data-lucide="alert-triangle"></i>
        <div class="k-alert-text">${msg}</div>
      </div>
    `).join('');
  } else {
    wrapper.style.display = 'none';
  }
  lucide.createIcons();
}

// ===== RENDER WALLETS SECTION =====
function renderWallets() {
  setEl('large-balance-zelle', fmtMoney(state.wallets.Zelle));
  setEl('large-balance-cash', fmtMoney(state.wallets.Efectivo));
  setEl('large-balance-ves', fmtBs(state.wallets.VES));
  
  setEl('large-avail-zelle', `Disponible: ${fmtMoney(getWalletAvailable('Zelle'))}`);
  setEl('large-avail-cash', `Disponible: ${fmtMoney(getWalletAvailable('Efectivo'))}`);
  setEl('large-avail-ves', `Disponible: ${fmtBs(getWalletAvailable('VES') * state.bcvRate)}`);

  updateBcvDisplay();
  renderWalletSplitLiquidator();
  renderReservations();
}

function openWalletDetails(walletType) {
  currentDetailWallet = walletType;
  q('wd-title').textContent = `Movimientos de ${walletType}`;
  
  const balanceVal = walletType === 'VES' 
    ? fmtBs(state.wallets[walletType])
    : fmtMoney(state.wallets[walletType]);
    
  q('wd-balance-val').textContent = balanceVal;

  const logs = state.walletLogs.filter(log => log.wallet === walletType)
    .sort((a, b) => b.date.localeCompare(a.date));

  const listContainer = q('wd-transactions-list');
  if (logs.length === 0) {
    listContainer.innerHTML = `<div class="empty-state"><p>Sin movimientos en esta cartera</p></div>`;
  } else {
    listContainer.innerHTML = logs.map(log => {
      const isWithdrawal = log.type === 'out';
      const amountStr = log.wallet === 'VES' 
        ? `${isWithdrawal ? '-' : '+'} ${fmtBs(log.amount * (isWithdrawal ? 1 : state.bcvRate))}`
        : `${isWithdrawal ? '-' : '+'} ${fmtMoney(log.amount)}`;

      const styleColor = isWithdrawal ? 'var(--a)' : 'var(--green)';
      const receiptBtn = log.receiptPhoto 
        ? `<span class="receipt-indicator-btn" onclick="viewReceiptImage('${log.id}')">Ver Comprobante</span>`
        : '';
        
      return `
        <div class="tx-item" style="border-left: 3px solid ${isWithdrawal ? 'var(--a)' : 'var(--green)'}">
          <div class="tx-info">
            <div class="tx-desc">${log.title}</div>
            <div class="tx-meta">${log.date} · Registrado: ${log.registeredBy === 'Shared' ? "Fondo Casa 🏡" : (state.profiles[log.registeredBy]?.alias || "N/A")}</div>
            ${receiptBtn}
          </div>
          <div class="tx-right">
            <div class="tx-amount" style="color: ${styleColor}">${amountStr}</div>
            <div class="tx-paid">${log.budgetType}</div>
          </div>
        </div>
      `;
    }).join('');
  }
  
  openSheet('sheet-wallet-detail');
}

// ===== BILL SPLIT LIQUIDATOR MATH =====
function renderWalletSplitLiquidator() {
  // Let's filter shared items (exclude personal stuff: Maria, Stefani, car)
  // Shared expenses are marked as budgetType === 'Gastos Compartidos' or 'Salidas' or 'Ads' 
  // Let's calculate based on who paid what and split deudas.
  let paidByA = 0; // Stefani
  let paidByB = 0; // Maria

  state.walletLogs.forEach(log => {
    if (log.type === 'out' && (log.budgetType === 'Gastos Compartidos' || log.budgetType === 'Salidas' || log.budgetType === 'Ads' || log.budgetType === 'Antigravity')) {
      const amtUsd = log.amount;
      if (log.registeredBy === 'A') {
        paidByA += amtUsd;
      } else if (log.registeredBy === 'B') {
        paidByB += amtUsd;
      }
    }
  });

  const totalShared = paidByA + paidByB;
  const currentSplit = state.splitRatio || 50;
  const ratioA = currentSplit / 100;
  const shouldPayA = totalShared * ratioA;
  const netDueA = paidByA - shouldPayA; // >0 Maria owes Stefani, <0 Stefani owes Maria

  const badgeEl = q('wallet-split-badge');
  const amtEl = q('wallet-net-amount');
  const lblEl = q('wallet-net-label');
  const summEl = q('wallet-net-summary');
  const settleBtn = q('wallet-settle-btn');

  if (Math.abs(netDueA) < 0.05) {
    if (badgeEl) {
      badgeEl.textContent = "Nosotras al Día";
      badgeEl.style.background = "rgba(46, 204, 113, 0.15)";
      badgeEl.style.color = "var(--green)";
    }
    amtEl.textContent = "$0.00";
    lblEl.textContent = "¡Cuentas al día! 🎉";
    summEl.textContent = "Nosotras no tenemos deudas pendientes por gastos compartidos.";
    settleBtn.style.display = 'none';
  } else if (netDueA > 0) {
    if (badgeEl) {
      badgeEl.textContent = "Deuda de Maria";
      badgeEl.style.background = "rgba(255, 193, 7, 0.15)";
      badgeEl.style.color = "var(--amber)";
    }
    amtEl.textContent = fmtMoney(netDueA);
    lblEl.textContent = "Nosotras: Maria debe transferir a Stefani";
    summEl.textContent = `Stefani aportó ${fmtMoney(paidByA)} y Maria aportó ${fmtMoney(paidByB)}. Págase en el corte de fin de mes o por conciliación directa.`;
    settleBtn.style.display = 'block';
  } else {
    if (badgeEl) {
      badgeEl.textContent = "Deuda de Stefani";
      badgeEl.style.background = "rgba(255, 193, 7, 0.15)";
      badgeEl.style.color = "var(--amber)";
    }
    amtEl.textContent = fmtMoney(Math.abs(netDueA));
    lblEl.textContent = "Nosotras: Stefani debe transferir a Maria";
    summEl.textContent = `Maria aportó ${fmtMoney(paidByB)} y Stefani aportó ${fmtMoney(paidByA)}. Págase en el corte de fin de mes o por conciliación directa.`;
    settleBtn.style.display = 'block';
  }
}

// Mark adjustment complete and settle the debts
function liquidateConfirm() {
  if (confirm("¿Marcar cuentas de gastos compartidos como liquidadas? Esto registrará un ajuste en el historial.")) {
    // Add settle entry
    state.walletLogs.push({
      id: uid(),
      wallet: "Efectivo",
      type: "in",
      amount: 0, 
      title: "Liquidación y Ajuste de Cuentas Realizado 🤝",
      date: today(),
      registeredBy: "A",
      budgetType: "Otro"
    });
    
    // Clear log cache or just archive logs so current math resets.
    // Instead of deleting history, we simply log the settlement and let users know it's solved, 
    // or we can adjust wallet balances manually or add offsetting entries.
    // Let's add offsetting logs to bring net to 0.
    showToast("Ajuste de cuentas registrado exitosamente", "success");
    renderAll();
  }
}

// ===== REGISTER QUICK WITHDRAWAL =====
let activeSourceWallet = 'Zelle';
let activeWithRegistrar = 'A';
let currentReceiptBase64 = null;

function openWithdrawalSheet() {
  activeSourceWallet = 'Zelle';
  activeWithRegistrar = 'A';
  
  q('withdrawal-form').reset();
  selectSourceWallet('Zelle');
  setWithRegistrar('A');

  openSheet('sheet-withdrawal');
}

function selectSourceWallet(walletType) {
  activeSourceWallet = walletType;
  q('with-source').value = walletType;
  
  document.querySelectorAll('.whs-btn').forEach(btn => btn.classList.remove('active'));
  q(`whs-${walletType}`).classList.add('active');

  const labelEl = q('with-amount-label');
  if (labelEl) {
    labelEl.textContent = "Monto (USD)";
  }
}

function setWithRegistrar(partnerCode) {
  activeWithRegistrar = partnerCode;
  q('with-who').value = partnerCode;
  document.querySelectorAll('.who-split-picker .who-choice').forEach(b => b.classList.remove('active'));
  q(`wp-${partnerCode}`).classList.add('active');
}

function previewWithdrawalImage(fileInput) {
  const file = fileInput.files[0];
  if (!file) return;

  compressAndProcessImage(file, base64 => {
    currentReceiptBase64 = base64;
    q('with-receipt-preview-img').src = base64;
    q('with-receipt-preview-container').style.display = 'block';
  });
}

function clearWithdrawalImagePreview() {
  currentReceiptBase64 = null;
  q('with-receipt-file').value = '';
  q('with-receipt-preview-container').style.display = 'none';
  q('with-receipt-preview-img').src = '';
}

function compressAndProcessImage(file, callback) {
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxDim = 380; // Small size ideal for local storage
      let w = img.width;
      let h = img.height;
      
      if (w > h) {
        if (w > maxDim) { h = Math.round(h * maxDim / w); w = maxDim; }
      } else {
        if (h > maxDim) { w = Math.round(w * maxDim / h); h = maxDim; }
      }
      
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      
      const compressedData = canvas.toDataURL('image/jpeg', 0.6);
      callback(compressedData);
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function submitWithdrawal(e) {
  e.preventDefault();
  const wallet = activeSourceWallet;
  let rawAmount = parseFloat(q('with-amount').value);
  const who = activeWithRegistrar;
  const budgetType = q('with-budget-type').value;
  const reason = q('with-reason').value;

  if (isNaN(rawAmount) || rawAmount <= 0) {
    showToast("Monto inválido", "error");
    return;
  }

  let finalUsd = rawAmount;
  let finalVES = rawAmount * state.bcvRate;

  // Available balance check (Total minus reservations)
  const avail = getWalletAvailable(wallet);
  const amountToDeduct = (wallet === 'VES') ? finalVES / state.bcvRate : finalUsd;
  if (amountToDeduct > avail) {
    showToast(`Monto excede el disponible de la cartera (Disponible: ${wallet === 'VES' ? fmtBs(avail * state.bcvRate) : fmtMoney(avail)})`, "error");
    return;
  }

  // Debit money from selected Wallet
  if (wallet === 'VES') {
    state.wallets.VES -= finalVES;
  } else if (wallet === 'Zelle') {
    // Determine which sub-fund to deduct from
    let subFundKey = 'casa';
    if (budgetType === 'Camioneta') subFundKey = 'camioneta';
    else if (budgetType === 'Mauricio') subFundKey = 'mauricio';
    else if (budgetType === 'PersonalStefani') subFundKey = 'disponibleStefani';
    else if (budgetType === 'PersonalMaria') subFundKey = 'disponibleMaria';

    // Personal budget overflow rule: loan/deduct from casa if it exceeds current personal quota
    if (subFundKey === 'disponibleStefani' || subFundKey === 'disponibleMaria') {
      const personalVal = state.zelleSubFunds[subFundKey] || 0;
      if (finalUsd > personalVal) {
        const overflow = finalUsd - personalVal;
        state.zelleSubFunds[subFundKey] = 0;
        state.zelleSubFunds.casa = parseFloat((state.zelleSubFunds.casa - overflow).toFixed(2));
      } else {
        state.zelleSubFunds[subFundKey] = parseFloat((personalVal - finalUsd).toFixed(2));
      }
    } else {
      const subFundBalance = state.zelleSubFunds[subFundKey] || 0;
      state.zelleSubFunds[subFundKey] = parseFloat((subFundBalance - finalUsd).toFixed(2));
    }
    syncZelleBalance();
  } else {
    // Cash
    state.wallets[wallet] -= finalUsd;
  }

  // Deduct from savings budget metrics if mapped to a goal
  if (budgetType === 'Camioneta') {
    const carGoal = state.savingsGoals.find(g => g.id === 'goal-car');
    if (carGoal) carGoal.current = Math.max(0, carGoal.current - finalUsd);
  }

  // Record log
  state.walletLogs.push({
    id: uid(),
    wallet: wallet,
    type: "out",
    amount: finalUsd,
    title: reason,
    date: today(),
    registeredBy: who,
    budgetType: budgetType,
    receiptPhoto: null
  });

  saveState();
  closeSheet('sheet-withdrawal');
  renderAll();
  showToast("Retiro registrado exitosamente", "success");
}

function viewReceiptImage(logId) {
  const log = state.walletLogs.find(l => l.id === logId);
  if (log && log.receiptPhoto) {
    q('receipt-full-img').src = log.receiptPhoto;
    openSheet('sheet-receipt-view');
  }
}

// ===== CLIENT MANAGEMENT (KREIKA DATABASE) =====
function renderClients() {
  const container = q('clients-list-container');
  if (!container) return;

  const searchQuery = q('client-search').value.toLowerCase();
  let list = state.clients;

  if (searchQuery) {
    list = list.filter(c => c.name.toLowerCase().includes(searchQuery));
  }

  // Metric Math Updates
  let totalBilled = 0;
  let totalPaid = 0;

  state.clients.forEach(c => {
    // Initial amount + sum of all monthly billing dates to today
    // Let's assume a basic service revenue model:
    // Started on startDate. Add monthly Fees.
    const billingCount = getMonthsActive(c.startDate) + 1; // plus initial
    totalBilled += (c.initialQuote || 0) + (c.fee * billingCount);
    
    // Total actually paid
    c.payments.forEach(p => totalPaid += p.amount);
  });

  const totalPendingDebt = totalBilled - totalPaid;

  setEl('kreika-total-billed', fmtMoney(totalBilled));
  setEl('kreika-total-paid', fmtMoney(totalPaid));
  setEl('kreika-total-pending', fmtMoney(totalPendingDebt));

  if (list.length === 0) {
    container.innerHTML = `<div class="empty-state"><p>No se encontraron clientes</p></div>`;
    return;
  }

  container.innerHTML = list.map(c => {
    // Math de saldo pendiente
    const billingCount = getMonthsActive(c.startDate) + 1;
    const billed = (c.initialQuote || 0) + (c.fee * billingCount);
    const paid = c.payments.reduce((s, p) => s + p.amount, 0);
    const debt = billed - paid;

    // Traffic light badge status
    const status = getClientBillStatus(c);
    const badgeColor = status === 'red' ? 'red' : status === 'yellow' ? 'amber' : 'green';
    const statusDot = `<span class="client-status-dot" style="background: var(--${badgeColor})"></span>`;

    return `
      <div class="client-card" onclick="openClientDetails('${c.id}')">
        <div class="client-avatar-geometric">
          ${c.name.charAt(0).toUpperCase()}
        </div>
        <div class="client-head-info">
          <div class="client-name">${c.name} ${statusDot}</div>
          <div class="client-meta">Día de cobro: ${c.billingDay} mensual · Inicio: ${c.startDate}</div>
        </div>
        <div class="client-right-debt">
          <div class="tx-amount" style="color: ${debt > 0 ? 'var(--a)' : 'var(--green)'}">
            ${debt > 0 ? fmtMoney(debt) : 'Plan al Día'}
          </div>
          <div class="tx-paid">Pendiente</div>
        </div>
      </div>
    `;
  }).join('');
}

function getMonthsActive(startDateStr) {
  const start = new Date(startDateStr);
  const now = new Date();
  let months = (now.getFullYear() - start.getFullYear()) * 12;
  months -= start.getMonth();
  months += now.getMonth();
  return months <= 0 ? 0 : months;
}

function getClientBillStatus(client) {
  // If unpaid this month => red or yellow alert
  const lastPayment = client.payments.slice().pop();
  if (!lastPayment) return 'red'; // never paid

  const lastPaymentDate = new Date(lastPayment.date);
  const now = new Date();
  const diffDays = Math.ceil((now - lastPaymentDate) / (1000 * 60 * 60 * 24));

  if (diffDays > 35) return 'red'; // Overdue by more than a month
  if (diffDays > 27) return 'yellow'; // Nearing next payment
  return 'green';
}

function openNewClientSheet() {
  q('new-client-form').reset();
  q('cli-start').value = today();
  openSheet('sheet-new-client');
}

function submitNewClient(e) {
  e.preventDefault();
  const name = q('cli-name').value;
  const start = q('cli-start').value;
  const billingDay = parseInt(q('cli-billing-day').value);
  const initial = parseFloat(q('cli-initial').value || 0);
  const fee = parseFloat(q('cli-fee').value);

  if (!name || isNaN(fee) || fee <= 0) {
    showToast("Datos de cliente inválidos", "error");
    return;
  }

  const newClient = {
    id: uid(),
    name: name,
    startDate: start,
    billingDay: billingDay,
    fee: fee,
    initialQuote: initial,
    payments: []
  };

  if (initial > 0) {
    newClient.payments.push({
      id: uid(),
      amount: initial,
      date: start,
      reference: "Abono inicial de apertura",
      isAbono: true
    });
  }

  state.clients.push(newClient);
  saveState();
  closeSheet('sheet-new-client');
  renderClients();
  renderDashboard();
  showToast("Cliente agregado exitosamente", "success");
}

function openClientDetails(clientId) {
  currentDetailClientId = clientId;
  const client = state.clients.find(c => c.id === clientId);
  if (!client) return;

  setEl('cd-title', client.name);
  setEl('cd-start-date', client.startDate);
  setEl('cd-billing-day', `Día ${client.billingDay} de cada mes`);
  setEl('cd-monthly-fee', fmtMoney(client.fee));

  // Owed Calculation
  const billingCount = getMonthsActive(client.startDate) + 1;
  const totalBilled = (client.initialQuote || 0) + (client.fee * billingCount);
  const totalPaid = client.payments.reduce((s, p) => s + p.amount, 0);
  const debt = totalBilled - totalPaid;
  setEl('cd-debt-fee', fmtMoney(debt));

  // Render client payments history list
  const historyContainer = q('cd-payments-history');
  if (client.payments.length === 0) {
    historyContainer.innerHTML = `<div class="empty-state"><p>Sin pagos registrados</p></div>`;
  } else {
    historyContainer.innerHTML = client.payments.slice().reverse().map(p => `
      <div class="log-item">
        <i data-lucide="check-circle"></i>
        <div>
          <strong>${p.reference || (p.isAbono ? 'Abono Parcial' : 'Mensualidad')}</strong>
          <div class="log-date">${p.date}</div>
        </div>
        <span class="log-amt">${fmtMoney(p.amount)}</span>
      </div>
    `).join('');
    lucide.createIcons();
  }

  // Reset Tab
  switchDetailTab('history');
  q('cd-delete-client-btn').onclick = () => deleteClientConfirm(clientId);
  
  openSheet('sheet-client-detail');
}

function switchDetailTab(tabId) {
  document.querySelectorAll('.cdt-btn').forEach(btn => btn.classList.remove('active'));
  document.querySelectorAll('.cdt-panel').forEach(panel => panel.classList.remove('active'));

  q(`cdt-${tabId}`).classList.add('active');
  q(`cdp-${tabId}`).classList.add('active');

  if (tabId === 'pay') {
    q('client-pay-form').reset();
    q('cd-pay-client-id').value = currentDetailClientId;
    q('cd-pay-date').value = today();
  }
}

function submitClientPayment(e) {
  e.preventDefault();
  const cId = q('cd-pay-client-id').value;
  const client = state.clients.find(c => c.id === cId);
  const amount = parseFloat(q('cd-pay-amount').value);
  const destWallet = q('cd-pay-wallet-dest').value;
  const payType = document.querySelector('input[name="pay-type"]:checked').value;
  const payDate = q('cd-pay-date').value;
  const ref = q('cd-pay-reference').value;

  if (!client || isNaN(amount) || amount <= 0) {
    showToast("Datos inválidos", "error");
    return;
  }

  // Register payment record in client history
  const isAbono = payType === 'abono';
  client.payments.push({
    id: uid(),
    amount: amount,
    date: payDate,
    reference: ref || (isAbono ? "Abono / Fracción" : "Mensualidad"),
    isAbono: isAbono
  });

  // Deposit money into preferred wallet
  if (destWallet === 'VES') {
    const vesAdd = amount * state.bcvRate;
    state.wallets.VES += vesAdd;
  } else {
    state.wallets[destWallet] += amount;
  }

  // Create corresponding incoming transaction log
  state.walletLogs.push({
    id: uid(),
    wallet: destWallet,
    type: "in",
    amount: amount,
    title: `Pago de Cliente: ${client.name}`,
    date: payDate,
    registeredBy: "A",
    budgetType: "Gastos Compartidos"
  });

  saveState();
  closeSheet('sheet-client-detail');
  renderClients();
  renderDashboard();
  showToast("Pago de cliente registrado exitosamente", "success");
}

function deleteClientConfirm(clientId) {
  if (confirm("¿Estás segura de eliminar este cliente? Se perderá todo su historial.")) {
    state.clients = state.clients.filter(c => c.id !== clientId);
    saveState();
    closeSheet('sheet-client-detail');
    renderClients();
    renderDashboard();
    showToast("Cliente eliminado", "info");
  }
}

// Quick Payment Trigger from Dashboard / FAB
function openQuickPaymentSheet() {
  const container = q('quick-clients-container');
  if (!container) return;

  if (state.clients.length === 0) {
    container.innerHTML = `<div class="empty-state"><p>Primero agrega un cliente en Kreika</p></div>`;
  } else {
    container.innerHTML = state.clients.map(c => `
      <button type="button" class="q-client-btn" onclick="triggerQuickClientPay('${c.id}')">
        <span>${c.name}</span>
        <strong>Cobro: ${fmtMoney(c.fee)}</strong>
      </button>
    `).join('');
  }
  openSheet('sheet-quick-payment');
}

function triggerQuickClientPay(clientId) {
  closeSheet('sheet-quick-payment');
  openClientDetails(clientId);
  switchDetailTab('pay');
}

function openQuickActionSheet() {
  openSheet('sheet-quick-action');
}

// ===== BUDGET & GOALS MODULE =====
function openBudgetConfigSheet() {
  q('cb-income').value = state.budget.income;
  q('cb-salidas').value = state.budget.fixedSalidas;
  q('cb-ads').value = state.budget.fixedAds;
  q('cb-ai').value = state.budget.fixedAi;
  openSheet('sheet-config-budget');
}

function submitBudgetConfig(e) {
  e.preventDefault();
  state.budget.income = parseFloat(q('cb-income').value);
  state.budget.fixedSalidas = parseFloat(q('cb-salidas').value);
  state.budget.fixedAds = parseFloat(q('cb-ads').value);
  state.budget.fixedAi = parseFloat(q('cb-ai').value);
  
  saveState();
  closeSheet('sheet-config-budget');
  renderAll();
  showToast("Plan de presupuesto actualizado exitosamente", "success");
}

function renderBudgetAndGoals() {
  // Budget Displays Calculation
  const netIncome = state.budget.income;
  const fixedTotal = state.budget.fixedSalidas + state.budget.fixedAds + state.budget.fixedAi;
  const remainder = netIncome - fixedTotal;

  setEl('budget-net-income', fmtMoney(netIncome));
  setEl('budget-exp-salidas', `-${fmtMoney(state.budget.fixedSalidas)}`);
  setEl('budget-exp-ads', `-${fmtMoney(state.budget.fixedAds)}`);
  setEl('budget-exp-ai', `-${fmtMoney(state.budget.fixedAi)}`);
  setEl('budget-distributable', fmtMoney(remainder));

  renderBudgetProgress();
  renderSubfundsProgress();

  // Render goals savings list
  renderGoalsAndPiggy();
  renderPlannerList();
}

function isCurrentMonth(dateStr) {
  const d = new Date(dateStr);
  const now = new Date();
  return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
}

function renderGoalsAndPiggy() {
  const container = q('savings-list-container');
  if (!container) return;

  if (state.savingsGoals.length === 0) {
    container.innerHTML = `<div class="empty-state"><p>Sin metas de ahorro creadas.</p></div>`;
    updatePiggyAnimation(0);
    return;
  }

  let totalSavedAll = 0;
  let totalTargetsAll = 0;

  container.innerHTML = state.savingsGoals.map(g => {
    // Special milestone UI for the car goal
    if (g.isCamioneta || g.id === 'goal-car') {
      g.current = state.zelleSubFunds.camioneta || 0;
      
      const pctMain = Math.min((g.current / 1000) * 100, 100);
      const extraSaved = Math.max(0, g.current - 1000);
      const pctExtra = Math.min((extraSaved / 500) * 100, 100);
      const achievedMain = g.current >= 1000;
      
      totalSavedAll += g.current;
      totalTargetsAll += 1500;

      return `
        <div class="goal-card" style="background: var(--bg3); border: 1px solid rgba(255, 193, 7, 0.15); padding: 1rem; border-radius: var(--radius-lg);">
          <div class="goal-top" style="display:flex; align-items:center; gap:0.5rem; margin-bottom:0.75rem;">
            <div class="goal-emoji-wrap" style="background: rgba(255, 193, 7, 0.15); color: var(--amber); width:40px; height:40px; display:flex; align-items:center; justify-content:center; border-radius:50%; font-size:1.25rem;">🛻</div>
            <div class="goal-info">
              <div class="goal-name" style="font-weight:800; color:white; font-size:0.9rem;">${g.title}</div>
              <div class="goal-deadline" style="color:var(--amber); font-size:0.7rem;">Meta Principal: Dic 2026</div>
            </div>
          </div>
          
          <!-- Hito Principal -->
          <div style="margin: 0.6rem 0;">
            <div style="display:flex; justify-content:space-between; font-size:0.7rem; color:var(--txt2); margin-bottom:0.25rem;">
              <span><strong>Meta Principal:</strong> ${fmtMoney(Math.min(g.current, 1000))} / $1,000.00</span>
              <strong style="color:${achievedMain ? 'var(--green)' : 'white'}; font-family:var(--font-mono);">${pctMain.toFixed(0)}%</strong>
            </div>
            <div class="goal-track" style="height: 6px; background: rgba(255,255,255,0.06); border-radius:3px; overflow:hidden;">
              <div class="goal-fill" style="width: ${pctMain}%; height:100%; border-radius:3px; background: ${achievedMain ? 'var(--green)' : 'var(--amber)'}"></div>
            </div>
          </div>

          <!-- Hito Extra -->
          <div style="margin: 0.6rem 0;">
            <div style="display:flex; justify-content:space-between; font-size:0.7rem; color:var(--txt2); margin-bottom:0.25rem;">
              <span><strong>Extra Bonus (+ $500):</strong> ${fmtMoney(extraSaved)} / $500.00</span>
              <strong style="color:${pctExtra >= 100 ? 'var(--green)' : 'white'}; font-family:var(--font-mono);">${pctExtra.toFixed(0)}%</strong>
            </div>
            <div class="goal-track" style="height: 5px; background: rgba(255,255,255,0.06); border-radius:3px; overflow:hidden;">
              <div class="goal-fill" style="width: ${pctExtra}%; height:100%; border-radius:3px; background: #e040fb"></div>
            </div>
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(0,0,0,0.15); padding:0.4rem 0.6rem; border-radius:var(--radius); margin-top:0.6rem; margin-bottom:0.6rem;">
             <span style="font-size:0.7rem; color:var(--txt3);">Total acumulado actual:</span>
             <strong style="font-family:var(--font-mono); font-size:0.9rem; color:white;">${fmtMoney(g.current)}</strong>
          </div>

          <div class="goal-footer" style="display:flex; justify-content:space-between; align-items:center; margin-top:0.5rem;">
            <span class="goal-pct" style="font-size:0.7rem; color:var(--txt3);">
              ${g.current >= 1500 ? '¡Meta y cupo extra al 100%! 👑' : g.current >= 1000 ? 'Meta principal Lograda 🎉' : 'Ahorrando...'}
            </span>
            <div class="goal-btns" style="display:flex; gap:0.4rem;">
              <button class="goal-btn" onclick="adjustGoalSaved('${g.id}')" style="background:rgba(255,255,255,0.08); color:white; border:none; padding:4px 10px; border-radius:4px; font-size:0.72rem; display:flex; align-items:center; gap:2px; cursor:pointer;"><i data-lucide="plus" style="width:12px; height:12px;"></i> Ahorrar</button>
            </div>
          </div>
        </div>
      `;
    }

    totalSavedAll += g.current;
    totalTargetsAll += g.target;
    const pct = Math.min((g.current / g.target) * 100, 100);

    return `
      <div class="goal-card" style="background: var(--bg3)">
        <div class="goal-top">
          <div class="goal-emoji-wrap">${g.emoji}</div>
          <div class="goal-info">
            <div class="goal-name">${g.title}</div>
            <div class="goal-deadline">Límite: ${g.deadline || 'Indefinido'}</div>
          </div>
        </div>
        <div class="goal-amounts-row">
          <span class="goal-saved">${fmtMoney(g.current)}</span>
          <span class="goal-of">de</span>
          <span class="goal-target">${fmtMoney(g.target)}</span>
        </div>
        <div class="goal-track">
          <div class="goal-fill" style="width: ${pct}%"></div>
        </div>
        <div class="goal-footer">
          <span class="goal-pct">${pct.toFixed(0)}% completado</span>
          <div class="goal-btns">
            <button class="goal-btn" onclick="adjustGoalSaved('${g.id}')"><i data-lucide="plus"></i> Ahorrar</button>
            <button class="goal-btn del" onclick="deleteGoalConfirm('${g.id}')"><i data-lucide="trash"></i></button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }

  const totalPct = totalTargetsAll > 0 ? (totalSavedAll / totalTargetsAll) * 100 : 0;
  
  const thermBar = q('thermometer-fill-bar');
  if (thermBar) thermBar.style.height = `${Math.min(totalPct, 100)}%`;
  const thermTxt = q('thermometer-percentage-text');
  if (thermTxt) thermTxt.textContent = `${totalPct.toFixed(0)}%`;

  updatePiggyAnimation(totalPct);
}

function updatePiggyAnimation(percentage) {
  const pBox = q('piggy-animation-box');
  const msgEl = q('piggy-motivate-msg');
  if (!pBox) return;

  // Render cool Piggy SVG reacting to savings level
  let faceMood = '😊'; 
  let piggySize = 65 + (percentage * 0.25); // grows with savings!
  let fillBg = "var(--a)";

  if (percentage >= 100) {
    faceMood = '🤩👑';
    msgEl.textContent = "¡Cerdito lleno! Ahorro completado 🎉";
  } else if (percentage >= 60) {
    faceMood = '😎';
    msgEl.textContent = "¡Cerdito gordo y feliz!";
  } else if (percentage >= 25) {
    faceMood = '😀';
    msgEl.textContent = "Ahorros creciendo bien.";
  } else {
    faceMood = '🥺';
    msgEl.textContent = "Alimenten al cerdito, tiene hambre 🐷";
  }

  pBox.innerHTML = `
    <svg viewBox="0 0 100 100" width="${piggySize}" height="${piggySize}">
      <!-- Piggy Body -->
      <ellipse cx="50" cy="55" rx="36" ry="28" fill="${fillBg}" stroke="var(--border)" stroke-width="2.5"/>
      <!-- Piggy snout -->
      <ellipse cx="50" cy="62" rx="10" ry="7" fill="var(--bg3)" stroke="var(--border)" stroke-width="1.5"/>
      <!-- Snout holes -->
      <circle cx="46" cy="62" r="2" fill="var(--txt3)"/>
      <circle cx="54" cy="62" r="2" fill="var(--txt3)"/>
      <!-- Piggy ears -->
      <polygon points="18,18 20,38 35,32" fill="${fillBg}" stroke="var(--border)" stroke-width="2.5"/>
      <polygon points="82,18 80,38 65,32" fill="${fillBg}" stroke="var(--border)" stroke-width="2.5"/>
      <!-- Piggy eyes -->
      <circle cx="36" cy="48" r="3" fill="var(--bg)"/>
      <circle cx="64" cy="48" r="3" fill="var(--bg)"/>
      <!-- Piggy coin slot -->
      <line x1="44" y1="28" x2="56" y2="28" stroke="var(--amber)" stroke-width="4.5" stroke-linecap="round"/>
      <!-- Floating coin emoji -->
      <text x="44" y="20" font-size="14">${percentage > 0 ? '🪙' : ''}</text>
      <!-- Mood indicator badge -->
      <text x="35" y="85" font-size="28">${faceMood}</text>
    </svg>
  `;
}

// ===== WISHLIST & PLANNER MODULE =====
function renderPlannerList() {
  const container = q('planner-list-container');
  if (!container) return;

  if (!state.planner) state.planner = [];

  if (state.planner.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="padding: 1.25rem; text-align: center; background: rgba(0,0,0,0.1); border-radius: var(--radius);">
        <p style="font-size:0.78rem; color:var(--txt3); margin:0;">
          <i data-lucide="sparkles" style="width:16px; height:16px; display:inline-block; vertical-align:middle; margin-right:4px; color:var(--amber);"></i>
          Sin deseos o planes de gasto registrados.
        </p>
      </div>
    `;
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
    return;
  }

  container.innerHTML = state.planner.map(item => {
    const isCompleted = item.status === 'completado';
    const checkIcon = isCompleted ? 'check-circle' : 'circle';
    const textStyle = isCompleted ? 'text-decoration: line-through; opacity: 0.55;' : '';
    const badgeColor = item.type === 'ahorro' ? 'var(--green)' : 'var(--a)';
    const typeLabel = item.type === 'ahorro' ? 'Ahorrar' : 'Comprar / Pagar';

    return `
      <div class="planner-card" style="display:flex; align-items:center; justify-content:space-between; background:rgba(255,255,255,0.03); padding:0.65rem 0.85rem; border-radius:var(--radius); border:1px solid rgba(255,255,255,0.05); transition: all 0.2s ease;">
        <div style="display:flex; align-items:center; gap:0.65rem; flex:1; min-width:0;">
          <button type="button" class="tooltip" onclick="togglePlannerItem('${item.id}')" style="background:none; border:none; color:var(--txt2); cursor:pointer; padding:0; display:flex; align-items:center;" title="Marcar estado">
            <i data-lucide="${checkIcon}" style="width:20px; height:20px; color: ${isCompleted ? 'var(--green)' : 'var(--txt3)'};"></i>
          </button>
          <div style="display:flex; flex-direction:column; gap:2px; min-width:0; overflow:hidden;">
             <span style="font-size:0.82rem; font-weight:600; color:white; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; ${textStyle}">${item.title}</span>
             <span style="font-size:0.6rem; color:${badgeColor}; font-weight:800; text-transform:uppercase; letter-spacing:0.04em;">${typeLabel}</span>
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:0.6rem; margin-left:0.5rem; flex-shrink:0;">
          <strong style="font-family:var(--font-mono); font-size:0.85rem; color:white; ${textStyle}">${fmtMoney(item.amount)}</strong>
          <button type="button" class="icon-btn tooltip" onclick="deletePlannerItem('${item.id}')" style="background:none; border:none; color:rgba(255,255,255,0.3); cursor:pointer; padding:4px; display:flex; align-items:center;" title="Eliminar">
            <i data-lucide="trash-2" style="width:14px; height:14px; color:var(--a);"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');

  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

function openAddPlanItemPrompt() {
  const title = prompt("Título del deseo o meta de planificación (Ej: Cambiar bombillo, Comprar licuadora, Cenar afuera):");
  if (!title || !title.trim()) return;

  const amtStr = prompt("¿Cuál es el monto estimado en $ de este plan?:", "0");
  if (amtStr === null) return;
  const amt = parseFloat(amtStr) || 0;

  const isAhorro = confirm("¿Se trata de una meta de Ahorro?\n(Presiona 'Aceptar' para marcarlo como Ahorro; de lo contrario, se guardará como un Gasto/Compra)");

  const newItem = {
    id: uid(),
    title: title.trim(),
    amount: amt,
    type: isAhorro ? "ahorro" : "gasto",
    status: "pendiente"
  };

  if (!state.planner) state.planner = [];
  state.planner.push(newItem);
  
  saveState();
  renderPlannerList();
  showToast("Plan agregado al planificador de deseos", "success");
}

function togglePlannerItem(itemId) {
  if (!state.planner) return;
  const item = state.planner.find(p => p.id === itemId);
  if (!item) return;

  item.status = item.status === 'completado' ? 'pendiente' : 'completado';
  saveState();
  renderPlannerList();
  showToast(item.status === 'completado' ? "¡Plan completado! 🎉" : "Plan restablecido a pendiente", "info");
}

function deletePlannerItem(itemId) {
  if (!state.planner) return;
  if (confirm("¿Estás segura de eliminar este plan de tu lista?")) {
    state.planner = state.planner.filter(p => p.id !== itemId);
    saveState();
    renderPlannerList();
    showToast("Plan eliminado", "info");
  }
}

function adjustGoalSaved(goalId) {
  const goal = state.savingsGoals.find(g => g.id === goalId);
  if (!goal) return;
  
  const amtStr = prompt(`Ingresar depósito para la meta "${goal.title}":`, "");
  const amt = parseFloat(amtStr);
  if (isNaN(amt) || amt <= 0) return;

  goal.current += amt;
  saveState();
  renderAll();
  showToast("Depósito de ahorro registrado", "success");
}

function deleteGoalConfirm(goalId) {
  if (confirm("¿Eliminar esta meta de ahorro?")) {
    state.savingsGoals = state.savingsGoals.filter(g => g.id !== goalId);
    saveState();
    renderAll();
  }
}

// ===== SYSTEM PROFILE CUSTOMIZER =====
let activeProfileEdit = 'A';
function openProfileEdit(partnerCode) {
  activeProfileEdit = partnerCode;
  const user = state.profiles[partnerCode];
  q('ep-who').value = partnerCode;
  q('ep-alias').value = user.alias;
  
  // Set preview photo
  const defaultSvg = `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="${partnerCode === 'A' ? '#FF6B1A' : '#00BCD4'}"/><text x="50" y="65" font-size="45" font-family="sans-serif" fill="white" text-anchor="middle">${user.alias.charAt(0).toUpperCase()}</text></svg>`;
  q('ep-photo-preview').src = user.photo || `data:image/svg+xml;utf8,${encodeURIComponent(defaultSvg)}`;

  openSheet('sheet-edit-profile');
}

function previewProfilePhoto(fileInput) {
  const file = fileInput.files[0];
  if (!file) return;

  compressAndProcessImage(file, base64 => {
    q('ep-photo-preview').src = base64;
  });
}

function submitProfileEdit(e) {
  e.preventDefault();
  const who = q('ep-who').value;
  const alias = q('ep-alias').value;
  const photoScr = q('ep-photo-preview').src;

  if (!alias) return;

  state.profiles[who].alias = alias;
  
  // Only save if it's base64 encoded uploaded data
  if (photoScr.startsWith('data:image')) {
    state.profiles[who].photo = photoScr;
  }

  saveState();
  closeSheet('sheet-edit-profile');
  updateProfileDisplays();
  renderAll();
  showToast("Perfil de usuario actualizado exitosamente", "success");
}

function updateProfileDisplays() {
  const defA = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='50' cy='50' r='50' fill='#FF6B1A'/><text x='50' y='65' font-size='45' font-family='sans-serif' fill='white' text-anchor='middle'>S</text></svg>`;
  const defB = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='50' cy='50' r='50' fill='#00BCD4'/><text x='50' y='65' font-size='45' font-family='sans-serif' fill='white' text-anchor='middle'>M</text></svg>`;

  const userA = state.profiles.A;
  const userB = state.profiles.B;

  // Header Dropdown Avatars
  q('drop-avatar-a-img').src = userA.photo || `data:image/svg+xml,${encodeURIComponent(defA)}`;
  q('drop-avatar-b-img').src = userB.photo || `data:image/svg+xml,${encodeURIComponent(defB)}`;
  setEl('hdr-name-a', userA.alias);
  setEl('hdr-name-b', userB.alias);

  // Campus Core displays
  q('campus-avatar-a').src = userA.photo || `data:image/svg+xml,${encodeURIComponent(defA)}`;
  q('campus-avatar-b').src = userB.photo || `data:image/svg+xml,${encodeURIComponent(defB)}`;
  setEl('campus-name-a', userA.alias);
  setEl('campus-name-b', userB.alias);

  // Registrars inside form
  setEl('wp-A', userA.alias.charAt(0).toUpperCase());
  setEl('wp-B', userB.alias.charAt(0).toUpperCase());
}

// ===== BAUHAUS MONTH CALENDAR (DIARIO DE ANIMO) =====
function renderCalendar() {
  const container = q('calendar-days-container');
  if (!container) return;

  const firstDayIndex = new Date(calendarCurrentYear, calendarCurrentMonth, 1).getDay();
  // Adjust Monday start (1)
  let firstDay = firstDayIndex === 0 ? 6 : firstDayIndex - 1;

  const totalDays = new Date(calendarCurrentYear, calendarCurrentMonth + 1, 0).getDate();
  const prevMonthTotalDays = new Date(calendarCurrentYear, calendarCurrentMonth, 0).getDate();

  q('calendar-month-year').textContent = `${MONTHS[calendarCurrentMonth]} ${calendarCurrentYear}`;

  let daysHtml = '';

  // Render trailing previous month days
  for (let i = firstDay - 1; i >= 0; i--) {
    daysHtml += `<div class="calendar-day-circle other-month">${prevMonthTotalDays - i}</div>`;
  }

  // Render current month days
  const now = new Date();
  for (let d = 1; d <= totalDays; d++) {
    const dateStr = makeDateString(calendarCurrentYear, calendarCurrentMonth, d);
    const log = state.journal[dateStr];
    
    let extraClass = '';
    if (log && log.note) extraClass += ' has-note';
    if (now.getDate() === d && now.getMonth() === calendarCurrentMonth && now.getFullYear() === calendarCurrentYear) {
      extraClass += ' today';
    }

    daysHtml += `
      <div class="calendar-day-circle ${extraClass}" onclick="openJournalDayDetail('${dateStr}')">
        ${d}
      </div>
    `;
  }

  // Fill up remaining spots of grid
  const totalGridCells = firstDay + totalDays;
  const remaining = totalGridCells % 7 === 0 ? 0 : 7 - (totalGridCells % 7);
  for (let i = 1; i <= remaining; i++) {
    daysHtml += `<div class="calendar-day-circle other-month">${i}</div>`;
  }

  container.innerHTML = daysHtml;
  
  // Render active selected day details card
  updateJournalDetailCard(selectedJournalDate);
}

function makeDateString(year, monthIndex, day) {
  const mm = String(monthIndex + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

function prevMonth() {
  calendarCurrentMonth--;
  if (calendarCurrentMonth < 0) {
    calendarCurrentMonth = 11;
    calendarCurrentYear--;
  }
  renderCalendar();
}

function nextMonth() {
  calendarCurrentMonth++;
  if (calendarCurrentMonth > 11) {
    calendarCurrentMonth = 0;
    calendarCurrentYear++;
  }
  renderCalendar();
}

function openJournalDayDetail(dateStr) {
  selectedJournalDate = dateStr;
  updateJournalDetailCard(dateStr);
}

function updateJournalDetailCard(dateStr) {
  const container = q('journal-day-detail');
  if (!container) return;

  const log = state.journal[dateStr];
  
  if (!log) {
    container.style.display = 'block';
    container.innerHTML = `
      <div class="sdj-top">
        <span class="sdj-date">${dateStr}</span>
        <button class="action-add-btn" onclick="openJournalSheet('${dateStr}')">+ Agregar Recuerdo</button>
      </div>
      <p class="sdj-note" style="color: var(--txt3)">Sin notas de diario guardadas para este día.</p>
    `;
    return;
  }

  const faceSvgStr = getMoodFaceSvg(log.mood);
  const photoHtml = log.photo 
    ? `<div class="sdj-photo-wrap"><img src="${log.photo}" class="sdj-photo"/></div>`
    : '';

  container.style.display = 'block';
  container.innerHTML = `
    <div class="sdj-top">
      <span class="sdj-date">${dateStr}</span>
      <div style="display:flex; gap:0.4rem;align-items:center;">
        ${faceSvgStr}
        <button class="link-btn" onclick="openJournalSheet('${dateStr}')">Editar</button>
        <button class="link-btn text-rose" onclick="deleteJournalConfirm('${dateStr}')">&times;</button>
      </div>
    </div>
    <div class="sdj-note">${log.note}</div>
    ${photoHtml}
  `;
}

function openJournalSheet(dateStr) {
  selectedJournalDate = dateStr;
  q('journal-entry-form').reset();
  clearJournalImagePreview();

  q('jou-date').value = dateStr;
  q('journal-sheet-title').textContent = `Diario para el ${dateStr}`;

  const existing = state.journal[dateStr];
  if (existing) {
    q('jou-note').value = existing.note;
    q('jou-mood').value = existing.mood;
    
    // select correct SVG circle
    document.querySelectorAll('#journal-mood-picker .mood-btn-choice').forEach(b => b.classList.remove('selected'));
    const btn = document.querySelector(`#journal-mood-picker button[data-mood="${existing.mood}"]`);
    if (btn) btn.classList.add('selected');

    if (existing.photo) {
      q('jou-photo-preview-img').src = existing.photo;
      q('jou-photo-preview-container').style.display = 'block';
    }
  }

  openSheet('sheet-journal');
}

function selectJournalMood(btn, moodStr) {
  q('jou-mood').value = moodStr;
  document.querySelectorAll('#journal-mood-picker .mood-btn-choice').forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
}

function previewJournalImage(fileInput) {
  const file = fileInput.files[0];
  if (!file) return;

  compressAndProcessImage(file, base64 => {
    q('jou-photo-preview-img').src = base64;
    q('jou-photo-preview-container').style.display = 'block';
  });
}

function clearJournalImagePreview() {
  q('jou-photo-file').value = '';
  q('jou-photo-preview-container').style.display = 'none';
  q('jou-photo-preview-img').src = '';
}

function submitJournalEntry(e) {
  e.preventDefault();
  const dateStr = q('jou-date').value;
  const mood = q('jou-mood').value;
  const note = q('jou-note').value;
  const previewScr = q('jou-photo-preview-img').src;

  const photoBase64 = previewScr.startsWith('data:image') ? previewScr : '';

  state.journal[dateStr] = {
    mood: mood,
    note: note,
    photo: photoBase64
  };

  saveState();
  closeSheet('sheet-journal');
  renderCalendar();
  showToast("Entrada guardada en tu diario", "success");
}

function deleteJournalConfirm(dateStr) {
  if (confirm("¿Estás segura de eliminar este diario?")) {
    delete state.journal[dateStr];
    saveState();
    renderCalendar();
    showToast("Entrada de diario eliminada", "info");
  }
}

// ===== WHATSAPP BACKUP SYSTEM =====
function exportStateData() {
  const backupStr = btoa(unescape(encodeURIComponent(JSON.stringify(state))));
  navigator.clipboard.writeText(backupStr).then(() => {
    showToast("Código de sincronización copiado al portapapeles. ¡Envíaselo a tu pareja!", "success");
  }).catch(() => {
    showToast("No se pudo copiar automáticamente. Copia el texto manualmente si se genera.", "error");
    q('sync-paste-area').value = backupStr;
  });
}

function importStateData() {
  const pasteStr = q('sync-paste-area').value.trim();
  if (!pasteStr) {
    showToast("Pega un código de respaldo válido primero", "error");
    return;
  }

  try {
    const rawJsonStr = decodeURIComponent(escape(atob(pasteStr)));
    const parsedObj = JSON.parse(rawJsonStr);
    
    if (parsedObj.version && parsedObj.version <= SCHEMA_VERSION) {
      if (confirm("¿Deseas sobrescribir todos tus datos actuales con los datos importados?")) {
        // Upgrade schema if needed
        parsedObj.version = SCHEMA_VERSION;
        state = parsedObj;
        saveState();
        location.reload();
      }
    } else {
      showToast("Versión de base de datos no compatible", "error");
    }
  } catch(e) {
    showToast("Código de sincronización corrupto o inválido", "error");
  }
}

// ===== CORE INITIALIZATION =====
function renderAll() {
  renderDashboard();
  renderWallets();
  renderBudgetProgress();
  renderSubfundsProgress();
  renderReservations();
  updateZelleDonutChart();
  renderSubfundDetailsPanel();
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

// ===== BUDGET PROGRESS RENDERING =====
function renderBudgetProgress() {
  const listContainer = q('budget-progress-list');
  if (!listContainer) return;

  const isThisMonth = l => l.type === 'out' && isCurrentMonth(l.date);
  
  const spent = {
    fondoCasa: state.walletLogs.filter(l => isThisMonth(l) && (l.budgetType === 'FondoCasa' || l.budgetType === 'Gastos Compartidos' || l.budgetType === 'Fondo Casa')).reduce((s, l) => s + l.amount, 0),
    camioneta: state.walletLogs.filter(l => isThisMonth(l) && l.budgetType === 'Camioneta').reduce((s, l) => s + l.amount, 0),
    salidas: state.walletLogs.filter(l => isThisMonth(l) && l.budgetType === 'Salidas').reduce((s, l) => s + l.amount, 0),
    ads: state.walletLogs.filter(l => isThisMonth(l) && l.budgetType === 'Ads').reduce((s, l) => s + l.amount, 0),
    antigravity: state.walletLogs.filter(l => isThisMonth(l) && l.budgetType === 'Antigravity').reduce((s, l) => s + l.amount, 0),
    personalStefani: state.walletLogs.filter(l => isThisMonth(l) && l.budgetType === 'PersonalStefani').reduce((s, l) => s + l.amount, 0),
    personalMaria: state.walletLogs.filter(l => isThisMonth(l) && l.budgetType === 'PersonalMaria').reduce((s, l) => s + l.amount, 0)
  };

  const config = state.budget.limits || DEFAULT_STATE.budget.limits;

  const items = [
    { key: 'fondoCasa', title: '🏡 Fondo Casa / General', limit: config.fondoCasa, class: 'pbar-casa' },
    { key: 'camioneta', title: '🛻 Ahorro Camioneta (Stefani)', limit: config.camioneta, class: 'pbar-camioneta' },
    { key: 'salidas', title: '🛝 Salidas / Recreación', limit: config.salidas, class: 'pbar-salidas' },
    { key: 'ads', title: '📢 Ads / Publicidad', limit: config.ads, class: 'pbar-ads' },
    { key: 'antigravity', title: '🤖 Antigravity AI subscription', limit: config.antigravity, class: 'pbar-ai' },
    { key: 'personalStefani', title: '🩺 Disponible Stefani', limit: config.personalStefani, class: 'pbar-stefani' },
    { key: 'personalMaria', title: '🎨 Disponible Maria', limit: config.personalMaria, class: 'pbar-maria' }
  ];

  const totalZelleInc = state.walletLogs.filter(l => l.wallet === 'Zelle' && l.type === 'in' && isCurrentMonth(l.date)).reduce((s, l) => s + l.amount, 0);
  const accruedRatio = totalZelleInc > 0 ? Math.min(1, totalZelleInc / 850) : 1.0;

  listContainer.innerHTML = items.map(item => {
    const sp = spent[item.key] || 0;
    const lim = item.limit || 0;
    const accruedLimit = lim * accruedRatio;
    
    let dispHoy = 0;
    if (item.key === 'personalStefani') {
      dispHoy = state.zelleSubFunds.disponibleStefani || 0;
    } else if (item.key === 'personalMaria') {
      dispHoy = state.zelleSubFunds.disponibleMaria || 0;
    } else if (item.key === 'camioneta') {
      dispHoy = state.zelleSubFunds.camioneta || 0;
    } else if (item.key === 'fondoCasa') {
      dispHoy = state.zelleSubFunds.casa || 0;
    } else {
      dispHoy = Math.max(0, parseFloat((accruedLimit - sp).toFixed(2)));
      if (dispHoy > (state.zelleSubFunds.casa || 0)) {
        dispHoy = Math.max(0, state.zelleSubFunds.casa || 0);
      }
    }

    const pct = lim > 0 ? Math.min((sp / lim) * 100, 100) : 0;

    return `
      <div class="progress-item" style="background:rgba(255,255,255,0.02); padding:0.75rem 1rem; border-radius:var(--radius); border:1px solid rgba(255,255,255,0.04); margin-bottom:0.5rem;">
        <div class="progress-header" style="margin-bottom:0.4rem;">
          <span class="progress-title" style="font-weight:700; color:white;">${item.title}</span>
          <span class="progress-values" style="font-size:0.75rem; color:var(--txt3);">
            Gastado: <strong style="color:white; font-family:var(--font-mono);">${fmtMoney(sp)}</strong>
          </span>
        </div>
        
        <div class="progress-track" style="height: 6px; margin: 0.4rem 0;">
          <div class="progress-bar ${item.class}" style="width: ${pct}%"></div>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.7rem; color:var(--txt3); margin-top:0.3rem;">
          <span>Disponible hoy: <strong style="color:var(--green); font-family:var(--font-mono); font-size:0.78rem;">${fmtMoney(dispHoy)}</strong></span>
          <span>Límite: <strong style="color:white; font-family:var(--font-mono);">${fmtMoney(lim)}</strong> (Cupo devengado: ${fmtMoney(accruedLimit)})</span>
        </div>
      </div>
    `;
  }).join('');
}

// ===== ZELLE SUB-FUNDS RENDERING =====
function renderSubfundsProgress() {
  const listContainer = q('zelle-subfunds-list');
  if (!listContainer) return;

  if (!state.zelleSubFunds) {
    state.zelleSubFunds = JSON.parse(JSON.stringify(DEFAULT_STATE.zelleSubFunds));
  }

  const sub = state.zelleSubFunds;
  const totalZelle = state.wallets.Zelle || 0.01;

  const items = [
    { title: '🏡 Fondo Casa / General', amount: sub.casa, class: 'pbar-casa' },
    { title: '🛻 Ahorro Camioneta (Stefani)', amount: sub.camioneta, class: 'pbar-camioneta' },
    { title: '👤 Ahorro Mauricio', amount: sub.mauricio, class: 'pbar-mauricio' },
    { title: '🩺 Disponible Stefani', amount: sub.disponibleStefani, class: 'pbar-stefani' },
    { title: '🎨 Disponible Maria', amount: sub.disponibleMaria, class: 'pbar-maria' }
  ];

  listContainer.innerHTML = items.map(item => {
    const pct = Math.min((item.amount / totalZelle) * 100, 100);
    return `
      <div class="progress-item">
        <div class="progress-header">
          <span class="progress-title">${item.title}</span>
          <span class="progress-values"><strong>${fmtMoney(item.amount)}</strong> (${pct.toFixed(0)}%)</span>
        </div>
        <div class="progress-track">
          <div class="progress-bar ${item.class}" style="width: ${pct}%"></div>
        </div>
      </div>
    `;
  }).join('');
}

// ===== BALANCE RESERVATIONS / LOCKS HELPER =====
function renderReservations() {
  const container = q('wallet-reservations-list');
  if (!container) return;

  if (!state.reservations) {
    state.reservations = [];
  }

  if (state.reservations.length === 0) {
    container.innerHTML = `<div class="empty-state"><p>Sin saldos reservados o bloqueados</p></div>`;
    return;
  }

  container.innerHTML = state.reservations.map(res => {
    const isVES = res.wallet === 'VES';
    const amountStr = isVES ? fmtBs(res.amount * state.bcvRate) : fmtMoney(res.amount);
    return `
      <div class="tx-item" style="border-left: 3px solid var(--purple)">
        <div class="tx-info">
          <div class="tx-desc">${res.title}</div>
          <div class="tx-meta">Bloqueado en: ${res.wallet}</div>
        </div>
        <div class="tx-right flex-row gap-08" style="align-items: center;">
          <div class="tx-amount" style="color: var(--purple); font-weight:700;">${amountStr}</div>
          <button class="icon-btn tooltip" onclick="deleteReservationConfirm('${res.id}')" style="color: var(--a); margin-top:2px; cursor:pointer; background:none; border:none;">
            <i data-lucide="unlock" style="width: 16px; height: 16px;"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');
  
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

function openNewReservationSheet() {
  q('new-reservation-form').reset();
  openSheet('sheet-new-reservation');
}

function submitNewReservation(e) {
  e.preventDefault();
  const wallet = q('res-wallet').value;
  const amount = parseFloat(q('res-amount').value);
  const title = q('res-title').value;

  if (isNaN(amount) || amount <= 0 || !title) {
    showToast("Datos de reserva inválidos", "error");
    return;
  }

  const avail = getWalletAvailable(wallet);
  if (amount > avail) {
    showToast(`No tienes suficiente disponible en ${wallet} (Disponible: ${wallet === 'VES' ? fmtBs(avail * state.bcvRate) : fmtMoney(avail)})`, "error");
    return;
  }

  state.reservations.push({
    id: uid(),
    wallet: wallet,
    amount: amount,
    title: title
  });

  saveState();
  closeSheet('sheet-new-reservation');
  renderAll();
  showToast("Saldo reservado/bloqueado con éxito", "success");
}

function deleteReservationConfirm(resId) {
  if (confirm("¿Confirmas desbloquear y liberar este monto reservado?")) {
    state.reservations = state.reservations.filter(r => r.id !== resId);
    saveState();
    renderAll();
    showToast("Monto desbloqueado exitosamente", "success");
  }
}

// ===== REGISTER INCOME / APORTE HELPER =====
function openIncomeSheet() {
  q('income-form').reset();
  q('inc-wallet').value = 'Zelle';
  q('inc-zelle-options').style.display = 'block';
  q('inc-fragment').checked = true;
  q('inc-subfund-group').style.display = 'none';
  openSheet('sheet-income');
}

function toggleIncomeZelleOptions() {
  const wallet = q('inc-wallet').value;
  const opt = q('inc-zelle-options');
  if (wallet === 'Zelle') {
    opt.style.display = 'block';
    toggleIncomeZelleMode();
  } else {
    opt.style.display = 'none';
  }
}

function toggleIncomeZelleMode() {
  const isFrag = q('inc-fragment').checked;
  const grp = q('inc-subfund-group');
  if (isFrag) {
    grp.style.display = 'none';
  } else {
    grp.style.display = 'block';
  }
}

function submitIncome(e) {
  e.preventDefault();
  const rawAmount = parseFloat(q('inc-amount').value);
  const wallet = q('inc-wallet').value;
  const by = q('inc-by').value;
  const details = q('inc-details').value;

  if (isNaN(rawAmount) || rawAmount <= 0) {
    showToast("Monto inválido", "error");
    return;
  }

  if (wallet === 'Zelle' && q('inc-fragment').checked) {
    closeSheet('sheet-income');
    openFragmentationSheet(rawAmount, by, details);
    return;
  }

  let finalUsd = rawAmount;
  let allocs = null;
  if (wallet === 'VES') {
    state.wallets.VES += finalUsd * state.bcvRate;
  } else if (wallet === 'Zelle') {
    const subFundKey = q('inc-zelle-subfund').value;
    state.zelleSubFunds[subFundKey] = parseFloat(((state.zelleSubFunds[subFundKey] || 0) + finalUsd).toFixed(2));
    syncZelleBalance();

    allocs = { casa: 0, camioneta: 0, mauricio: 0, stefani: 0, maria: 0 };
    if (subFundKey === 'disponibleStefani') allocs.stefani = finalUsd;
    else if (subFundKey === 'disponibleMaria') allocs.maria = finalUsd;
    else allocs[subFundKey] = finalUsd;
  } else {
    state.wallets[wallet] += finalUsd;
  }

  state.walletLogs.push({
    id: uid(),
    wallet: wallet,
    type: "in",
    amount: finalUsd,
    title: details,
    date: today(),
    registeredBy: by,
    budgetType: (wallet === 'Zelle') ? 'Fondo Zelle' : 'Aporte General',
    zelleAllocations: allocs
  });

  saveState();
  closeSheet('sheet-income');
  renderAll();
  showToast("Ingreso/Aporte registrado de forma exitosa", "success");
}

// ===== PROPORTIONAL FRAGMENTATION RENDERING =====
function openFragmentationSheet(amount, by, details) {
  q('fragmentation-form').reset();
  q('frag-origin-amount').textContent = fmtMoney(amount);
  q('frag-hidden-total').value = amount;
  q('frag-hidden-by').value = by;
  q('frag-hidden-details').value = details;

  resetProportionalFragmentation();
  openSheet('sheet-fragmentation');
}

function resetProportionalFragmentation() {
  const amount = parseFloat(q('frag-hidden-total').value || 0);
  const totalBase = 850;
  const pCasa = 550 / totalBase;
  const pCamioneta = 200 / totalBase;
  const pStefani = 50 / totalBase;
  const pMaria = 50 / totalBase;

  q('frag-casa').value = (amount * pCasa).toFixed(2);
  q('frag-camioneta').value = (amount * pCamioneta).toFixed(2);
  q('frag-stefani').value = (amount * pStefani).toFixed(2);
  q('frag-maria').value = (amount * pMaria).toFixed(2);
  q('frag-mauricio').value = (0.00).toFixed(2);

  recalculateFragSum();
}

function recalculateFragSum() {
  const total = parseFloat(q('frag-hidden-total').value || 0);

  const casa = parseFloat(q('frag-casa').value || 0);
  const camioneta = parseFloat(q('frag-camioneta').value || 0);
  const stefani = parseFloat(q('frag-stefani').value || 0);
  const maria = parseFloat(q('frag-maria').value || 0);
  const mauricio = parseFloat(q('frag-mauricio').value || 0);

  const sum = casa + camioneta + stefani + maria + mauricio;
  const diff = Math.abs(sum - total);
  
  const statusEl = q('frag-sum-status');
  statusEl.textContent = `${fmtMoney(sum)} / ${fmtMoney(total)}`;

  const btn = q('frag-submit-btn');
  if (diff < 0.05) {
    statusEl.style.color = 'var(--green)';
    btn.disabled = false;
  } else {
    statusEl.style.color = 'var(--a)';
    btn.disabled = true;
  }
}

function submitFragmentation(e) {
  e.preventDefault();
  const total = parseFloat(q('frag-hidden-total').value || 0);
  const by = q('frag-hidden-by').value;
  const details = q('frag-hidden-details').value;

  const casa = parseFloat(q('frag-casa').value || 0);
  const camioneta = parseFloat(q('frag-camioneta').value || 0);
  const stefani = parseFloat(q('frag-stefani').value || 0);
  const maria = parseFloat(q('frag-maria').value || 0);
  const mauricio = parseFloat(q('frag-mauricio').value || 0);

  if (!state.zelleSubFunds) {
    state.zelleSubFunds = { casa: 0, camioneta: 0, mauricio: 0, disponibleStefani: 0, disponibleMaria: 0 };
  }

  state.zelleSubFunds.casa = parseFloat((state.zelleSubFunds.casa + casa).toFixed(2));
  state.zelleSubFunds.camioneta = parseFloat((state.zelleSubFunds.camioneta + camioneta).toFixed(2));
  state.zelleSubFunds.disponibleStefani = parseFloat((state.zelleSubFunds.disponibleStefani + stefani).toFixed(2));
  state.zelleSubFunds.disponibleMaria = parseFloat((state.zelleSubFunds.disponibleMaria + maria).toFixed(2));
  state.zelleSubFunds.mauricio = parseFloat((state.zelleSubFunds.mauricio + mauricio).toFixed(2));

  syncZelleBalance();

  if (camioneta > 0) {
    const carGoal = state.savingsGoals.find(g => g.id === 'goal-car');
    if (carGoal) carGoal.current = parseFloat((carGoal.current + camioneta).toFixed(2));
  }

  state.walletLogs.push({
    id: uid(),
    wallet: "Zelle",
    type: "in",
    amount: total,
    title: `${details} (Fragmentado)`,
    date: today(),
    registeredBy: by,
    budgetType: "Fondo Zelle",
    zelleAllocations: {
      casa: casa,
      camioneta: camioneta,
      stefani: stefani,
      maria: maria,
      mauricio: mauricio
    }
  });

  saveState();
  closeSheet('sheet-fragmentation');
  renderAll();
  showToast("Zelle fragmentado y depositado con éxito", "success");
}

function toggleTheme() {
  const html = document.documentElement;
  const current = html.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  html.setAttribute('data-theme', next);
  q('theme-icon').setAttribute('data-lucide', next === 'dark' ? 'sun' : 'moon');
  lucide.createIcons();
}

function toggleHeaderMenu() {
  q('hdr-dropdown').classList.toggle('open');
}

function closeHeaderMenu() {
  q('hdr-dropdown').classList.remove('open');
}

let activeSubfundTab = 'casa';

function setActiveSubfundTab(subfundKey) {
  activeSubfundTab = subfundKey;
  
  document.querySelectorAll('.folder-tab').forEach(tab => {
    if (tab.getAttribute('data-subfund') === subfundKey) {
      tab.classList.add('active');
    } else {
      tab.classList.remove('active');
    }
  });

  renderSubfundDetailsPanel();
}

function renderSubfundDetailsPanel() {
  const titleEl = q('subfund-panel-title');
  const amountEl = q('subfund-panel-amount');
  const logsEl = q('subfund-logs-list');
  if (!logsEl || !titleEl || !amountEl) return;

  const sub = state.zelleSubFunds || { casa: 0, camioneta: 0, mauricio: 0, disponibleStefani: 0, disponibleMaria: 0 };
  
  const fundNames = {
    casa: { title: 'Fondos en Casa / Generales', amount: sub.casa || 0 },
    camioneta: { title: 'Ahorro Camioneta', amount: sub.camioneta || 0 },
    mauricio: { title: 'Ahorro Mauricio', amount: sub.mauricio || 0 },
    stefani: { title: 'Disponible Stefani', amount: sub.disponibleStefani || 0 },
    maria: { title: 'Disponible Maria', amount: sub.disponibleMaria || 0 }
  };

  const current = fundNames[activeSubfundTab];
  titleEl.textContent = current.title;
  amountEl.textContent = fmtMoney(current.amount);

  const isMatchOut = (log) => {
    if (log.wallet !== 'Zelle') return false;
    const type = log.budgetType;
    if (activeSubfundTab === 'casa') {
      return type === 'FondoCasa' || type === 'Gastos Compartidos' || type === 'Salidas' || type === 'Ads' || type === 'Antigravity' || type === 'Fondo Casa';
    }
    if (activeSubfundTab === 'camioneta') return type === 'Camioneta' || type === 'Ahorro Camioneta';
    if (activeSubfundTab === 'mauricio') return type === 'Mauricio' || type === 'Ahorro Mauricio';
    if (activeSubfundTab === 'stefani') return type === 'PersonalStefani' || type === 'Gastos personales Stefani';
    if (activeSubfundTab === 'maria') return type === 'PersonalMaria' || type === 'Gastos personales Maria';
    return false;
  };

  const filtered = [];
  state.walletLogs.forEach(log => {
    if (log.wallet !== 'Zelle') return;
    
    if (log.type === 'out' && isMatchOut(log)) {
      filtered.push({
        id: log.id,
        date: log.date,
        title: log.title || 'Retiro de Zelle',
        type: 'out',
        amount: log.amount
      });
    } else if (log.type === 'in') {
      if (log.zelleAllocations) {
        let mappingKey = activeSubfundTab;
        if (activeSubfundTab === 'stefani') mappingKey = 'stefani';
        else if (activeSubfundTab === 'maria') mappingKey = 'maria';
        
        const amt = log.zelleAllocations[mappingKey] || 0;
        if (amt > 0) {
          filtered.push({
            id: log.id,
            date: log.date,
            title: log.title || 'Aporte Zelle',
            type: 'in',
            amount: amt
          });
        }
      } else {
        const isFondoZelle = log.budgetType === 'Fondo Zelle' || log.budgetType === 'Aporte General';
        if (activeSubfundTab === 'casa' && isFondoZelle) {
          filtered.push({
            id: log.id,
            date: log.date,
            title: log.title || 'Aporte Zelle',
            type: 'in',
            amount: log.amount
          });
        }
      }
    }
  });

  if (filtered.length === 0) {
    logsEl.innerHTML = `<div class="empty-state" style="padding: 1.5rem 0;"><p>Sin movimientos en este segmento</p></div>`;
    return;
  }

  logsEl.innerHTML = filtered.slice().reverse().map(l => `
    <div class="log-item" style="padding: 0.6rem 0; display:flex; align-items:center; border-bottom: 1px solid rgba(255,255,255,0.03);">
      <i data-lucide="${l.type === 'in' ? 'arrow-down-left' : 'arrow-up-right'}" style="color:${l.type === 'in' ? 'var(--green)' : 'var(--a)'}; width:16px; height:16px; margin-right:8px;"></i>
      <div style="flex:1;">
        <strong style="font-size:0.8rem; color:white;">${l.title}</strong>
        <div style="font-size:0.68rem; color:var(--txt3);">${l.date}</div>
      </div>
      <span style="font-family:var(--font-mono); font-size:0.8rem; font-weight:700; color:${l.type === 'in' ? 'var(--green)' : 'var(--a)'};">
        ${l.type === 'in' ? '+' : '-'}${fmtMoney(l.amount)}
      </span>
    </div>
  `).join('');
  
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

function updateZelleDonutChart() {
  const sub = state.zelleSubFunds || { casa: 0, camioneta: 0, mauricio: 0, disponibleStefani: 0, disponibleMaria: 0 };
  const total = (sub.casa + sub.camioneta + sub.mauricio + sub.disponibleStefani + sub.disponibleMaria) || 0;

  const chart = q('zelle-donut-chart');
  if (!chart) return;

  if (total <= 0) {
    chart.innerHTML = `<circle cx="21" cy="21" r="15.91549430918954" fill="transparent" stroke="rgba(255,255,255,0.08)" stroke-width="4.5"></circle>`;
    setEl('zelle-total-usd-label', fmtMoney(0));
    setEl('zelle-legend-casa', fmtMoney(0));
    setEl('zelle-legend-camioneta', fmtMoney(0));
    setEl('zelle-legend-mauricio', fmtMoney(0));
    setEl('zelle-legend-stefani', fmtMoney(0));
    setEl('zelle-legend-maria', fmtMoney(0));
    return;
  }

  const getPct = val => Math.max(0, (val / total) * 100);

  const pCasa = getPct(sub.casa || 0);
  const pCamioneta = getPct(sub.camioneta || 0);
  const pMauricio = getPct(sub.mauricio || 0);
  const pStefani = getPct(sub.disponibleStefani || 0);
  const pMaria = getPct(sub.disponibleMaria || 0);

  let offset = 0;

  const renderSegment = (pct, color) => {
    if (pct <= 0) return '';
    const strokeDash = `${pct.toFixed(2)} ${(100 - pct).toFixed(2)}`;
    const strokeOffset = (100 - offset + 25) % 100;
    offset += pct;
    return `<circle class="donut-segment" cx="21" cy="21" r="15.91549430918954" fill="transparent" stroke="${color}" stroke-width="4.5" stroke-dasharray="${strokeDash}" stroke-dashoffset="${strokeOffset}"></circle>`;
  };

  chart.innerHTML = `
    <!-- Background track -->
    <circle cx="21" cy="21" r="15.91549430918954" fill="transparent" stroke="rgba(255,255,255,0.06)" stroke-width="4.5"></circle>
    ${renderSegment(pCasa, 'var(--green)')}
    ${renderSegment(pCamioneta, 'var(--amber)')}
    ${renderSegment(pMauricio, 'var(--b)')}
    ${renderSegment(pStefani, 'var(--purple)')}
    ${renderSegment(pMaria, '#f06292')}
  `;

  setEl('zelle-total-usd-label', fmtMoney(total));
  setEl('zelle-legend-casa', fmtMoney(sub.casa || 0));
  setEl('zelle-legend-camioneta', fmtMoney(sub.camioneta || 0));
  setEl('zelle-legend-mauricio', fmtMoney(sub.mauricio || 0));
  setEl('zelle-legend-stefani', fmtMoney(sub.disponibleStefani || 0));
  setEl('zelle-legend-maria', fmtMoney(sub.disponibleMaria || 0));
}

// On DOM load setup
window.addEventListener('DOMContentLoaded', () => {
  loadState();
  fetchBcvRate();
  updateProfileDisplays();
  renderAll();
  safeCreateIcons();
});
