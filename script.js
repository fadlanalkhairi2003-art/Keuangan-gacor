// ─── STATE ───────────────────────────────────────────────────────────────────
const APP = {
  transactions: [],
  budgets: [],
  portfolio: [],
  editingId: null,
  charts: {},
};

// ─── STORAGE ──────────────────────────────────────────────────────────────────
function saveData() {
  localStorage.setItem('fadlan_transactions', JSON.stringify(APP.transactions));
  localStorage.setItem('fadlan_budgets', JSON.stringify(APP.budgets));
  localStorage.setItem('fadlan_portfolio', JSON.stringify(APP.portfolio));
}

function loadData() {
  try {
    APP.transactions = JSON.parse(localStorage.getItem('fadlan_transactions') || '[]');
    APP.budgets = JSON.parse(localStorage.getItem('fadlan_budgets') || '[]');
    APP.portfolio = JSON.parse(localStorage.getItem('fadlan_portfolio') || '[]');
  } catch(e) {
    APP.transactions = []; APP.budgets = []; APP.portfolio = [];
  }
}

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function genId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

function formatRp(num) {
  if (num === undefined || num === null) return 'Rp0';
  const abs = Math.abs(num);
  if (abs >= 1e9) return (num < 0 ? '-' : '') + 'Rp' + (abs/1e9).toFixed(1) + 'M';
  if (abs >= 1e6) return (num < 0 ? '-' : '') + 'Rp' + (abs/1e6).toFixed(1) + 'jt';
  return 'Rp' + new Intl.NumberFormat('id-ID').format(num);
}

function formatDate(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

function today() {
  return new Date().toISOString().split('T')[0];
}

function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
}

function isThisMonth(dateStr) {
  return dateStr && dateStr.startsWith(currentMonth());
}

const CATEGORIES = {
  makanan: { label: 'Makanan', icon: '🍜', color: 'amber' },
  transport: { label: 'Transport', icon: '🚗', color: 'blue' },
  belanja: { label: 'Belanja', icon: '🛍️', color: 'red' },
  hiburan: { label: 'Hiburan', icon: '🎮', color: 'blue' },
  kesehatan: { label: 'Kesehatan', icon: '💊', color: 'emerald' },
  tagihan: { label: 'Tagihan', icon: '📋', color: 'amber' },
  pendidikan: { label: 'Pendidikan', icon: '📚', color: 'blue' },
  investasi: { label: 'Investasi', icon: '📈', color: 'emerald' },
  gaji: { label: 'Gaji', icon: '💰', color: 'emerald' },
  freelance: { label: 'Freelance', icon: '💻', color: 'emerald' },
  lainnya: { label: 'Lainnya', icon: '📦', color: 'gray' },
};

const ASSET_TYPES = {
  saham: { label: 'Saham', icon: '📈', color: 'emerald' },
  crypto: { label: 'Crypto', icon: '₿', color: 'amber' },
  emas: { label: 'Emas', icon: '🥇', color: 'amber' },
  cash: { label: 'Cash', icon: '💵', color: 'blue' },
  reksa: { label: 'Reksa Dana', icon: '📊', color: 'blue' },
};

const WALLETS = {
  mandiri: { label: 'Mandiri', icon: '🏦', color: 'blue' },
  seabank: { label: 'SeaBank', icon: '🏦', color: 'amber' },
  jago: { label: 'Bank Jago', icon: '🏦', color: 'amber' },
  dana: { label: 'DANA', icon: '📱', color: 'blue' },
  gopay: { label: 'GoPay', icon: '📱', color: 'emerald' },
  cash: { label: 'Tunai', icon: '💵', color: 'emerald' },
};

// ─── AI PARSER ────────────────────────────────────────────────────────────────
function parseAIInput(text) {
  const lower = text.toLowerCase();
  let amount = 0;
  let description = text.trim();
  let type = 'expense';
  let category = 'lainnya';
  let wallet = 'cash'; // Default wallet

  // Extract amount
  const patterns = [
    /(\d[\d.,]*)\s*(ribu|rb|k)\b/i,
    /(\d[\d.,]*)\s*(juta|jt|m)\b/i,
    /(\d[\d.,]*)\s*(miliar|M)\b/,
    /rp\.?\s*(\d[\d.,]*)/i,
    /(\d{4,})/,
  ];

  for (const p of patterns) {
    const m = lower.match(p);
    if (m) {
      let num = parseFloat(m[1].replace(/[.,]/g, ''));
      if (/ribu|rb|k/.test(m[0])) num *= 1000;
      else if (/juta|jt/.test(m[0])) num *= 1e6;
      else if (/miliar|M/.test(m[0])) num *= 1e9;
      amount = num;
      break;
    }
  }

  // Detect income
  const incomeWords = ['gaji','terima','dapat','pemasukan','income','freelance','bayaran','transfer masuk'];
  if (incomeWords.some(w => lower.includes(w))) {
    type = 'income';
    category = lower.includes('gaji') ? 'gaji' : lower.includes('freelance') ? 'freelance' : 'lainnya';
  }

  // Detect category
  if (type !== 'income') {
    if (/makan|sate|nasi|mie|kopi|cafe|resto|warung|bakso|makan/.test(lower)) category = 'makanan';
    else if (/grab|gojek|ojek|bus|commuter|bbm|bensin|parkir|tol|taxi/.test(lower)) category = 'transport';
    else if (/beli|shopee|tokopedia|mall|toko|baju|sepatu|hp/.test(lower)) category = 'belanja';
    else if (/netflix|game|bioskop|film|spotify|hiburan/.test(lower)) category = 'hiburan';
    else if (/dokter|obat|apotek|kesehatan|rs|klinik/.test(lower)) category = 'kesehatan';
    else if (/listrik|air|internet|token|tagihan|pln/.test(lower)) category = 'tagihan';
    else if (/buku|kursus|kuliah|sekolah|pendidikan/.test(lower)) category = 'pendidikan';
    else if (/saham|invest|reksa|crypto|bitcoin/.test(lower)) { category = 'investasi'; type = 'expense'; }
  }

  // Detect Wallet
  if (/mandiri/.test(lower)) wallet = 'mandiri';
  else if (/seabank|sea bank/.test(lower)) wallet = 'seabank';
  else if (/jago/.test(lower)) wallet = 'jago';
  else if (/dana/.test(lower)) wallet = 'dana';
  else if (/gopay|go pay/.test(lower)) wallet = 'gopay';

  // Clean description
  description = text
    .replace(/rp\.?\s*[\d.,]+\s*(ribu|juta|miliar|rb|k|jt|m)?/gi, '')
    .replace(/[\d.,]+\s*(ribu|juta|miliar|rb|k|jt|m)/gi, '')
    .replace(/pakai|pake|dengan|via|ke/gi, '')
    .replace(/mandiri|seabank|sea bank|jago|dana|gopay|go pay/gi, '')
    .trim();

  if (!description) description = CATEGORIES[category]?.label || 'Transaksi';
  description = description.charAt(0).toUpperCase() + description.slice(1);

  return { amount, description, category, type, wallet };
}

// ─── CALCULATE TOTALS ─────────────────────────────────────────────────────────
function getMonthlyStats() {
  const monthly = APP.transactions.filter(t => isThisMonth(t.date));
  const income = monthly.filter(t => t.type === 'income').reduce((s,t) => s+t.amount, 0);
  const expense = monthly.filter(t => t.type === 'expense').reduce((s,t) => s+t.amount, 0);
  return { income, expense, net: income - expense };
}

function getTotalBalance() {
  const all = APP.transactions;
  const income = all.filter(t => t.type === 'income').reduce((s,t) => s+t.amount, 0);
  const expense = all.filter(t => t.type === 'expense').reduce((s,t) => s+t.amount, 0);
  return income - expense;
}

function getNetWorth() {
  const balance = getTotalBalance();
  const portfolioValue = APP.portfolio.reduce((s,p) => {
    // Toleransi jika menggunakan data lama yang tersimpan di `currentValue`
    const priceNow = p.currentPrice !== undefined ? parseFloat(p.currentPrice) : parseFloat(p.currentValue||0);
    return s + (priceNow * parseFloat(p.quantity||1));
  }, 0);
  return balance + portfolioValue;
}

function getHealthScore() {
  const { income, expense } = getMonthlyStats();
  if (!income) return 0;
  const savingRate = (income - expense) / income;
  const hasPortfolio = APP.portfolio.length > 0;
  const hasEmergency = getTotalBalance() >= income * 3;

  let score = 0;
  if (savingRate >= 0.3) score += 40;
  else if (savingRate >= 0.2) score += 28;
  else if (savingRate >= 0.1) score += 16;
  else if (savingRate > 0) score += 8;
  if (hasPortfolio) score += 30;
  if (hasEmergency) score += 30;
  return Math.min(100, Math.round(score));
}

// ─── NAVIGATION ───────────────────────────────────────────────────────────────
function navigate(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('page-' + pageId)?.classList.add('active');
  document.querySelector(`[data-page="${pageId}"]`)?.classList.add('active');
  renderPage(pageId);
  // Close mobile sidebar
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarBackdrop').classList.remove('open');
}

function renderPage(pageId) {
  switch(pageId) {
    case 'dashboard': renderDashboard(); break;
    case 'transactions': renderTransactions(); break;
    case 'portfolio': renderPortfolio(); break;
    case 'budget': renderBudget(); break;
    case 'insights': renderInsights(); break;
    case 'settings': renderSettings(); break;
  }
}

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
function renderDashboard() {
  const { income, expense } = getMonthlyStats();
  const balance = getTotalBalance();
  const netWorth = getNetWorth();
  const score = getHealthScore();

  document.getElementById('stat-balance').textContent = formatRp(balance);
  document.getElementById('stat-income').textContent = formatRp(income);
  document.getElementById('stat-expense').textContent = formatRp(expense);
  document.getElementById('stat-networth').textContent = formatRp(netWorth);

  renderHealthScore(score);
  renderDashboardChart();
  renderWallets();
  renderRecentTransactions();
  renderAIInsightDashboard();
}

function renderWallets() {
  const el = document.getElementById('wallet-list');
  if (!el) return;
  const balances = {};
  
  // Initialize with 0
  Object.keys(WALLETS).forEach(w => balances[w] = 0);

  // Calculate actual balances
  APP.transactions.forEach(t => {
    const wKey = t.wallet || 'cash';
    if(balances[wKey] !== undefined) {
      if (t.type === 'income') balances[wKey] += t.amount;
      if (t.type === 'expense') balances[wKey] -= t.amount;
    }
  });

  el.innerHTML = Object.entries(WALLETS).map(([key, w]) => `
    <div class="wallet-card">
      <div class="wallet-card-header">
        <span>${w.icon}</span> ${w.label}
      </div>
      <div class="wallet-bal ${balances[key] < 0 ? 'text-red' : ''}">${formatRp(balances[key])}</div>
    </div>
  `).join('');
}

function renderHealthScore(score) {
  const ring = document.getElementById('health-score-ring');
  const val = document.getElementById('health-score-val');
  if (!ring || !val) return;

  const r = 38;
  const circ = 2 * Math.PI * r;
  const pct = score / 100;
  const offset = circ * (1 - pct);

  let color = score >= 70 ? '#10b981' : score >= 40 ? '#f59e0b' : '#f43f5e';

  ring.innerHTML = `
    <circle cx="50" cy="50" r="${r}" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="6"/>
    <circle cx="50" cy="50" r="${r}" fill="none" stroke="${color}" stroke-width="6"
      stroke-dasharray="${circ}" stroke-dashoffset="${offset}"
      stroke-linecap="round" style="transition:stroke-dashoffset 1s ease"/>
  `;
  val.textContent = score;

  const indicators = document.getElementById('health-indicators');
  if (!indicators) return;
  const { income, expense } = getMonthlyStats();
  const savingRate = income ? Math.round(((income-expense)/income)*100) : 0;
  const balance = getTotalBalance();
  const efMonths = income ? (balance/(income||1)).toFixed(1) : 0;
  const hasInvest = APP.portfolio.length > 0;

  indicators.innerHTML = `
    <div class="health-item">
      <div class="health-dot" style="background:${savingRate>=20?'#10b981':savingRate>=10?'#f59e0b':'#f43f5e'}"></div>
      <span class="health-name">Saving Rate</span>
      <span class="health-val">${savingRate}%</span>
    </div>
    <div class="health-item">
      <div class="health-dot" style="background:${parseFloat(efMonths)>=3?'#10b981':parseFloat(efMonths)>=1?'#f59e0b':'#f43f5e'}"></div>
      <span class="health-name">Dana Darurat</span>
      <span class="health-val">${efMonths} bln</span>
    </div>
    <div class="health-item">
      <div class="health-dot" style="background:${hasInvest?'#10b981':'#f43f5e'}"></div>
      <span class="health-name">Investasi</span>
      <span class="health-val">${hasInvest ? APP.portfolio.length + ' aset' : 'Belum ada'}</span>
    </div>
  `;
}

function renderDashboardChart() {
  const ctx = document.getElementById('dashChart');
  if (!ctx) return;

  if (APP.charts.dash) { APP.charts.dash.destroy(); }

  const last6 = getLast6MonthsData();
  const hasData = last6.incomes.some(v=>v>0) || last6.expenses.some(v=>v>0);

  if (!hasData) {
    document.getElementById('dashChartEmpty').style.display = 'flex';
    return;
  }
  document.getElementById('dashChartEmpty').style.display = 'none';

  APP.charts.dash = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: last6.labels,
      datasets: [
        {
          label: 'Pemasukan',
          data: last6.incomes,
          backgroundColor: 'rgba(16,185,129,0.7)',
          borderRadius: 6,
          borderSkipped: false,
        },
        {
          label: 'Pengeluaran',
          data: last6.expenses,
          backgroundColor: 'rgba(244,63,94,0.5)',
          borderRadius: 6,
          borderSkipped: false,
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: '#8898aa', font: { size: 11 }, boxWidth: 10, padding: 16 } },
        tooltip: {
          backgroundColor: '#1a2332',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          titleColor: '#f0f6ff',
          bodyColor: '#8898aa',
          callbacks: { label: ctx => formatRp(ctx.parsed.y) }
        }
      },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#4a5568', font: { size: 11 } } },
        y: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#4a5568', font: { size: 11 }, callback: v => formatRp(v) } }
      }
    }
  });
}

function getLast6MonthsData() {
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    months.push({
      key: `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`,
      label: d.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' })
    });
  }

  return {
    labels: months.map(m => m.label),
    incomes: months.map(m => APP.transactions.filter(t => t.type==='income' && t.date?.startsWith(m.key)).reduce((s,t)=>s+t.amount,0)),
    expenses: months.map(m => APP.transactions.filter(t => t.type==='expense' && t.date?.startsWith(m.key)).reduce((s,t)=>s+t.amount,0)),
  };
}

function renderRecentTransactions() {
  const el = document.getElementById('recent-txn-list');
  if (!el) return;
  const recent = [...APP.transactions].sort((a,b)=>b.date?.localeCompare(a.date||'')||0).slice(0, 5);

  if (!recent.length) {
    el.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">💳</div>
        <div class="empty-title">Belum ada transaksi</div>
        <div class="empty-sub">Mulai catat keuangan Anda dengan menambahkan transaksi pertama</div>
      </div>`;
    return;
  }

  el.innerHTML = recent.map(t => {
    const cat = CATEGORIES[t.category] || CATEGORIES.lainnya;
    return `
      <tr>
        <td><span class="text-muted" style="font-size:11px">${formatDate(t.date)}</span></td>
        <td>
          <span class="badge badge-${cat.color}">${cat.icon} ${cat.label}</span>
        </td>
        <td style="color:var(--text-primary);font-weight:500">${t.description}</td>
        <td class="${t.type==='income'?'amount-pos':'amount-neg'}" style="text-align:right;font-weight:600;white-space:nowrap">
          ${t.type==='income'?'+':'-'}${formatRp(t.amount)}
        </td>
      </tr>`;
  }).join('');
}

function renderAIInsightDashboard() {
  const el = document.getElementById('ai-insight-dash');
  if (!el) return;

  const { income, expense } = getMonthlyStats();
  if (!income && !expense) {
    el.innerHTML = `
      <div class="insight-card ai-primary">
        <div class="insight-card-header">
          <span class="insight-badge">✨ AI Insight</span>
        </div>
        <div class="insight-title">Belum cukup data untuk analisis AI.</div>
        <div class="insight-text mt-8">Tambahkan transaksi pertama Anda untuk mendapatkan rekomendasi finansial berbasis AI.</div>
      </div>`;
    return;
  }

  const savingRate = income ? Math.round(((income-expense)/income)*100) : 0;
  const tips = [];
  if (savingRate < 20 && income > 0) tips.push(`Saving rate Anda ${savingRate}% — target minimal 20% dari pemasukan.`);
  if (expense > income) tips.push('⚠️ Pengeluaran melebihi pemasukan bulan ini. Perlu evaluasi segera.');
  if (!APP.portfolio.length) tips.push('Anda belum memiliki aset investasi. Pertimbangkan mulai berinvestasi.');
  if (APP.portfolio.length > 0) tips.push(`Portfolio Anda terdiri dari ${APP.portfolio.length} aset. Diversifikasi yang baik.`);
  if (savingRate >= 30) tips.push(`Hebat! Saving rate ${savingRate}% sangat baik. Alokasikan sebagian ke investasi.`);

  const tip = tips[0] || 'Keuangan Anda berjalan dengan baik. Pertahankan!';

  el.innerHTML = `
    <div class="insight-card ai-primary">
      <div class="insight-card-header">
        <span class="insight-badge">✨ AI Insight</span>
      </div>
      <div class="insight-title">Analisis Keuangan Bulan Ini</div>
      <div class="insight-text mt-8">${tip}</div>
      ${tips.length > 1 ? `<div class="insight-text mt-8" style="opacity:0.7">${tips[1]}</div>` : ''}
    </div>`;
}

// ─── TRANSACTIONS ─────────────────────────────────────────────────────────────
function renderTransactions() {
  const tbody = document.getElementById('txn-table-body');
  const empty = document.getElementById('txn-empty');
  if (!tbody) return;

  if (!APP.transactions.length) {
    tbody.innerHTML = '';
    empty.style.display = 'flex';
    return;
  }
  empty.style.display = 'none';

  const sorted = [...APP.transactions].sort((a,b) => (b.date||'').localeCompare(a.date||''));

  tbody.innerHTML = sorted.map(t => {
    const cat = CATEGORIES[t.category] || CATEGORIES.lainnya;
    const wKey = t.wallet || 'cash';
    const wObj = WALLETS[wKey] || WALLETS.cash;

    return `
      <tr>
        <td><span style="font-size:12px;color:var(--text-muted)">${formatDate(t.date)}</span></td>
        <td><span class="badge badge-${wObj.color}" style="background:transparent;border:1px solid rgba(255,255,255,0.1)">${wObj.icon} ${wObj.label}</span></td>
        <td><span class="badge badge-${cat.color}">${cat.icon} ${cat.label}</span></td>
        <td style="color:var(--text-primary);font-weight:500;max-width:200px">${t.description}</td>
        <td class="${t.type==='income'?'amount-pos':'amount-neg'}" style="text-align:right;white-space:nowrap">
          ${t.type==='income'?'+':'-'}${formatRp(t.amount)}
        </td>
        <td>
          <span class="badge ${t.type==='income'?'badge-emerald':'badge-red'}">${t.type==='income'?'Pemasukan':'Pengeluaran'}</span>
        </td>
        <td>
          <div style="display:flex;gap:6px">
            <button class="btn btn-secondary btn-sm btn-icon" onclick="openEditTransaction('${t.id}')" title="Edit">✏️</button>
            <button class="btn btn-danger btn-sm btn-icon" onclick="deleteTransaction('${t.id}')" title="Hapus">🗑️</button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

function handleAIInput() {
  const input = document.getElementById('ai-text-input');
  const text = input.value.trim();
  if (!text) return;
  const parsed = parseAIInput(text);
  
  // Pre-fill form
  document.getElementById('txn-desc').value = parsed.description;
  document.getElementById('txn-amount').value = parsed.amount || '';
  document.getElementById('txn-category').value = parsed.category;
  document.getElementById('txn-type').value = parsed.type;
  document.getElementById('txn-wallet').value = parsed.wallet;
  document.getElementById('txn-date').value = today();
  
  input.value = '';
  openModal('txnModal');
}

function openAddTransaction() {
  APP.editingId = null;
  document.getElementById('txnModalTitle').textContent = 'Tambah Transaksi';
  document.getElementById('txn-desc').value = '';
  document.getElementById('txn-amount').value = '';
  document.getElementById('txn-category').value = 'makanan';
  document.getElementById('txn-type').value = 'expense';
  document.getElementById('txn-wallet').value = 'mandiri'; // Default rekening pertama
  document.getElementById('txn-date').value = today();
  openModal('txnModal');
}

function openEditTransaction(id) {
  const t = APP.transactions.find(x => x.id === id);
  if (!t) return;
  APP.editingId = id;
  document.getElementById('txnModalTitle').textContent = 'Edit Transaksi';
  document.getElementById('txn-desc').value = t.description;
  document.getElementById('txn-amount').value = t.amount;
  document.getElementById('txn-category').value = t.category;
  document.getElementById('txn-type').value = t.type;
  document.getElementById('txn-wallet').value = t.wallet || 'cash';
  document.getElementById('txn-date').value = t.date;
  openModal('txnModal');
}

function saveTransaction() {
  const desc = document.getElementById('txn-desc').value.trim();
  const amount = parseFloat(document.getElementById('txn-amount').value);
  const category = document.getElementById('txn-category').value;
  const type = document.getElementById('txn-type').value;
  const wallet = document.getElementById('txn-wallet').value;
  const date = document.getElementById('txn-date').value;

  if (!desc || !amount || isNaN(amount) || amount <= 0) {
    showToast('Isi semua field dengan benar!', 'error');
    return;
  }

  if (APP.editingId) {
    const idx = APP.transactions.findIndex(x => x.id === APP.editingId);
    if (idx >= 0) {
      APP.transactions[idx] = { ...APP.transactions[idx], desc, description: desc, amount, category, type, wallet, date };
    }
    showToast('Transaksi diperbarui!', 'success');
  } else {
    APP.transactions.push({ id: genId(), description: desc, amount, category, type, wallet, date });
    showToast('Transaksi ditambahkan!', 'success');
  }

  saveData();
  closeModal('txnModal');
  renderTransactions();
  renderDashboard();
  APP.editingId = null;
}

function deleteTransaction(id) {
  if (!confirm('Hapus transaksi ini?')) return;
  APP.transactions = APP.transactions.filter(t => t.id !== id);
  saveData();
  renderTransactions();
  renderDashboard();
  showToast('Transaksi dihapus.', 'success');
}

// ─── BUDGET ───────────────────────────────────────────────────────────────────
function renderBudget() {
  const el = document.getElementById('budget-list');
  const empty = document.getElementById('budget-empty');
  if (!el) return;

  if (!APP.budgets.length) {
    el.innerHTML = '';
    empty.style.display = 'flex';
    return;
  }
  empty.style.display = 'none';

  el.innerHTML = APP.budgets.map(b => {
    const spent = APP.transactions
      .filter(t => t.type==='expense' && t.category===b.category && isThisMonth(t.date))
      .reduce((s,t)=>s+t.amount, 0);
    const pct = b.limit > 0 ? Math.min(100, Math.round((spent/b.limit)*100)) : 0;
    const cat = CATEGORIES[b.category] || CATEGORIES.lainnya;
    const colorClass = pct >= 90 ? 'red' : pct >= 70 ? 'amber' : 'emerald';
    const color = pct >= 90 ? 'var(--red)' : pct >= 70 ? 'var(--amber)' : 'var(--emerald)';

    return `
      <div class="budget-item animate-in">
        <div class="budget-item-header">
          <div>
            <span style="font-size:18px;margin-right:8px">${cat.icon}</span>
            <span class="budget-name">${b.name || cat.label}</span>
            ${pct >= 90 ? '<span class="badge badge-red ml-8">⚠️ Hampir Habis</span>' : ''}
          </div>
          <div class="flex gap-6">
            <button class="btn btn-secondary btn-sm btn-icon" onclick="openEditBudget('${b.id}')">✏️</button>
            <button class="btn btn-danger btn-sm btn-icon" onclick="deleteBudget('${b.id}')">🗑️</button>
          </div>
        </div>
        <div class="progress-header">
          <span style="font-size:12px;color:var(--text-secondary)">${formatRp(spent)} / ${formatRp(b.limit)}</span>
          <span class="progress-pct" style="color:${color}">${pct}%</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${colorClass}" style="width:${pct}%"></div>
        </div>
        <div style="font-size:11px;color:var(--text-muted);margin-top:6px">
          Sisa: ${formatRp(Math.max(0, b.limit - spent))}
        </div>
      </div>`;
  }).join('');
}

function openAddBudget() {
  APP.editingId = null;
  document.getElementById('budgetModalTitle').textContent = 'Tambah Budget';
  document.getElementById('budget-name-input').value = '';
  document.getElementById('budget-category').value = 'makanan';
  document.getElementById('budget-limit').value = '';
  openModal('budgetModal');
}

function openEditBudget(id) {
  const b = APP.budgets.find(x => x.id === id);
  if (!b) return;
  APP.editingId = id;
  document.getElementById('budgetModalTitle').textContent = 'Edit Budget';
  document.getElementById('budget-name-input').value = b.name || '';
  document.getElementById('budget-category').value = b.category;
  document.getElementById('budget-limit').value = b.limit;
  openModal('budgetModal');
}

function saveBudget() {
  const name = document.getElementById('budget-name-input').value.trim();
  const category = document.getElementById('budget-category').value;
  const limit = parseFloat(document.getElementById('budget-limit').value);

  if (!limit || isNaN(limit) || limit <= 0) {
    showToast('Masukkan nominal budget yang valid!', 'error');
    return;
  }

  if (APP.editingId) {
    const idx = APP.budgets.findIndex(x => x.id === APP.editingId);
    if (idx >= 0) APP.budgets[idx] = { ...APP.budgets[idx], name: name || CATEGORIES[category]?.label, category, limit };
    showToast('Budget diperbarui!', 'success');
  } else {
    APP.budgets.push({ id: genId(), name: name || CATEGORIES[category]?.label, category, limit });
    showToast('Budget ditambahkan!', 'success');
  }

  saveData();
  closeModal('budgetModal');
  renderBudget();
  APP.editingId = null;
}

function deleteBudget(id) {
  if (!confirm('Hapus budget ini?')) return;
  APP.budgets = APP.budgets.filter(b => b.id !== id);
  saveData();
  renderBudget();
  showToast('Budget dihapus.', 'success');
}

// ─── PORTFOLIO ────────────────────────────────────────────────────────────────
function renderPortfolio() {
  const el = document.getElementById('portfolio-grid');
  const empty = document.getElementById('portfolio-empty');
  if (!el) return;

  let totalValue = 0;
  let totalCost = 0;

  // Kalkulasi total
  APP.portfolio.forEach(p => {
    const qty = parseFloat(p.quantity || 1);
    const avgP = parseFloat(p.avgPrice || 0);
    // Untuk backward compatibility (jika ada yg save sblm update ini)
    const priceNow = p.currentPrice !== undefined ? parseFloat(p.currentPrice) : parseFloat(p.currentValue || 0);
    
    totalCost += (avgP * qty);
    totalValue += (priceNow * qty);
  });

  const totalPnl = totalValue - totalCost;
  const pnlPct = totalCost > 0 ? ((totalPnl/totalCost)*100).toFixed(2) : 0;

  document.getElementById('pf-total-value').textContent = formatRp(totalValue);
  document.getElementById('pf-total-pnl').textContent = (totalPnl >= 0 ? '+' : '') + formatRp(totalPnl);
  document.getElementById('pf-total-pnl').className = totalPnl >= 0 ? 'stat-value text-emerald' : 'stat-value text-red';
  document.getElementById('pf-total-pct').textContent = (totalPnl >= 0 ? '+' : '') + pnlPct + '%';
  document.getElementById('pf-total-pct').className = totalPnl >= 0 ? 'stat-change up' : 'stat-change down';

  if (!APP.portfolio.length) {
    el.innerHTML = '';
    empty.style.display = 'flex';
    return;
  }
  empty.style.display = 'none';

  el.innerHTML = APP.portfolio.map(p => {
    const qty = parseFloat(p.quantity || 1);
    const avgP = parseFloat(p.avgPrice || 0);
    const priceNow = p.currentPrice !== undefined ? parseFloat(p.currentPrice) : parseFloat(p.currentValue || 0);
    
    const cost = avgP * qty;
    const val = priceNow * qty;
    const pnl = val - cost;
    const pct = cost > 0 ? ((pnl/cost)*100).toFixed(2) : 0;
    const isPos = pnl >= 0;
    
    const atype = ASSET_TYPES[p.type] || ASSET_TYPES.saham;
    const qtyLabel = p.type === 'saham' ? 'Lembar' : 'Unit';

    return `
      <div class="portfolio-card ${isPos?'pos':'neg'} animate-in">
        <div class="pf-header">
          <div>
            <div class="pf-asset-name">${p.name}</div>
            <span class="badge badge-${atype.color}">${atype.icon} ${atype.label}</span>
          </div>
          <span style="font-size:20px">${atype.icon}</span>
        </div>
        <div class="pf-value ${isPos?'pos':'neg'}">${formatRp(val)}</div>
        <div style="font-size:12px;color:${isPos?'var(--emerald)':'var(--red)'}">
          ${isPos?'▲':'▼'} ${Math.abs(pct)}% (${isPos?'+':''}${formatRp(pnl)})
        </div>
        <div class="pf-detail">
          <div class="pf-detail-item">
            <div class="pf-detail-label">Qty (${qtyLabel})</div>
            <div class="pf-detail-val">${qty}</div>
          </div>
          <div class="pf-detail-item">
            <div class="pf-detail-label">Avg Price</div>
            <div class="pf-detail-val">${formatRp(avgP)}</div>
          </div>
          <div class="pf-detail-item">
            <div class="pf-detail-label">Price Now</div>
            <div class="pf-detail-val">${formatRp(priceNow)}</div>
          </div>
        </div>
        <div style="margin-top:12px;font-size:11px;font-weight:500;color:var(--text-secondary);background:rgba(255,255,255,0.03);padding:6px;border-radius:6px;border:1px solid var(--border)">
          Total Modal: ${formatRp(cost)}
        </div>
        <div class="pf-actions">
          <button class="btn btn-secondary btn-sm" onclick="openEditPortfolio('${p.id}')">✏️ Edit</button>
          <button class="btn btn-danger btn-sm" onclick="deletePortfolio('${p.id}')">🗑️ Hapus</button>
        </div>
      </div>`;
  }).join('');
}

function openAddPortfolio() {
  APP.editingId = null;
  document.getElementById('pfModalTitle').textContent = 'Tambah Aset';
  ['pf-name','pf-quantity','pf-avg-price','pf-current-price'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('pf-type').value = 'saham';
  openModal('pfModal');
}

function openEditPortfolio(id) {
  const p = APP.portfolio.find(x => x.id === id);
  if (!p) return;
  APP.editingId = id;
  document.getElementById('pfModalTitle').textContent = 'Edit Aset';
  document.getElementById('pf-name').value = p.name;
  document.getElementById('pf-type').value = p.type;
  document.getElementById('pf-quantity').value = p.quantity;
  document.getElementById('pf-avg-price').value = p.avgPrice;
  // Cek apakah data lama menggunakan currentValue
  document.getElementById('pf-current-price').value = p.currentPrice !== undefined ? p.currentPrice : p.currentValue;
  openModal('pfModal');
}

function savePortfolio() {
  const name = document.getElementById('pf-name').value.trim();
  const type = document.getElementById('pf-type').value;
  const quantity = parseFloat(document.getElementById('pf-quantity').value);
  const avgPrice = parseFloat(document.getElementById('pf-avg-price').value);
  const currentPrice = parseFloat(document.getElementById('pf-current-price').value);

  if (!name || isNaN(quantity) || quantity <= 0) {
    showToast('Isi semua field yang diperlukan!', 'error');
    return;
  }

  if (APP.editingId) {
    const idx = APP.portfolio.findIndex(x => x.id === APP.editingId);
    if (idx >= 0) APP.portfolio[idx] = { ...APP.portfolio[idx], name, type, quantity, avgPrice: avgPrice||0, currentPrice: currentPrice||0 };
    showToast('Aset diperbarui!', 'success');
  } else {
    APP.portfolio.push({ id: genId(), name, type, quantity, avgPrice: avgPrice||0, currentPrice: currentPrice||0 });
    showToast('Aset ditambahkan!', 'success');
  }

  saveData();
  closeModal('pfModal');
  renderPortfolio();
  APP.editingId = null;
}

function deletePortfolio(id) {
  if (!confirm('Hapus aset ini?')) return;
  APP.portfolio = APP.portfolio.filter(p => p.id !== id);
  saveData();
  renderPortfolio();
  showToast('Aset dihapus.', 'success');
}

// ─── INSIGHTS ─────────────────────────────────────────────────────────────────
function renderInsights() {
  const el = document.getElementById('insights-content');
  if (!el) return;

  const { income, expense } = getMonthlyStats();
  const hasData = income > 0 || expense > 0;

  if (!hasData) {
    el.innerHTML = `
      <div class="card">
        <div class="empty-state" style="padding:60px 24px">
          <div class="empty-icon" style="font-size:32px;width:70px;height:70px">🤖</div>
          <div class="empty-title">Belum cukup data untuk analisis AI.</div>
          <div class="empty-sub">Tambahkan transaksi terlebih dahulu untuk mendapatkan insight keuangan dari AI.</div>
        </div>
      </div>`;
    return;
  }

  const savingRate = income > 0 ? Math.round(((income-expense)/income)*100) : 0;
  
  // Update kalkulasi total portfolio untuk insight
  const pfValue = APP.portfolio.reduce((s,p) => {
    const priceNow = p.currentPrice !== undefined ? parseFloat(p.currentPrice) : parseFloat(p.currentValue||0);
    return s + (priceNow * parseFloat(p.quantity||1));
  }, 0);
  
  const score = getHealthScore();

  // Category breakdown
  const catBreakdown = {};
  APP.transactions.filter(t=>t.type==='expense'&&isThisMonth(t.date)).forEach(t => {
    catBreakdown[t.category] = (catBreakdown[t.category]||0) + t.amount;
  });
  const topCat = Object.entries(catBreakdown).sort((a,b)=>b[1]-a[1]).slice(0,3);

  const warnings = [];
  const recommendations = [];

  if (expense > income && income > 0) warnings.push({ icon:'⚠️', text: `Pengeluaran (${formatRp(expense)}) melebihi pemasukan (${formatRp(income)}) bulan ini.`, level:'red' });
  if (savingRate < 10 && income > 0) warnings.push({ icon:'📉', text: `Saving rate sangat rendah: ${savingRate}%. Idealnya minimal 20%.`, level:'amber' });
  if (!APP.portfolio.length) warnings.push({ icon:'💼', text: 'Anda belum memiliki portofolio investasi.', level:'amber' });

  if (savingRate >= 30) recommendations.push({ icon:'🌟', text: `Saving rate ${savingRate}% sangat baik! Pertimbangkan alokasi ke investasi produktif.` });
  if (pfValue > 0) recommendations.push({ icon:'📈', text: `Total nilai portfolio Anda: ${formatRp(pfValue)}. Terus tambah aset secara rutin.` });
  if (savingRate >= 20 && savingRate < 30) recommendations.push({ icon:'✅', text: `Saving rate ${savingRate}% cukup baik. Target naik ke 30%!` });
  recommendations.push({ icon:'💡', text: 'Alokasikan minimal 10% penghasilan untuk dana darurat (3-6x pengeluaran bulanan).' });

  el.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px" class="insights-grid">

      <div class="card" style="grid-column:1/-1">
        <div class="flex items-center gap-8 mb-16">
          <span style="font-size:20px">📊</span>
          <div>
            <div class="section-title" style="font-size:16px">Evaluasi Bulan Ini</div>
            <div class="section-sub">${new Date().toLocaleDateString('id-ID',{month:'long',year:'numeric'})}</div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px">
          <div style="text-align:center;padding:16px;background:rgba(255,255,255,0.03);border-radius:10px;border:1px solid var(--border)">
            <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;letter-spacing:.8px;margin-bottom:8px">Saving Rate</div>
            <div style="font-family:var(--font-display);font-size:28px;font-weight:800;color:${savingRate>=20?'var(--emerald)':savingRate>=10?'var(--amber)':'var(--red)'}">${savingRate}%</div>
          </div>
          <div style="text-align:center;padding:16px;background:rgba(255,255,255,0.03);border-radius:10px;border:1px solid var(--border)">
            <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;letter-spacing:.8px;margin-bottom:8px">Health Score</div>
            <div style="font-family:var(--font-display);font-size:28px;font-weight:800;color:${score>=70?'var(--emerald)':score>=40?'var(--amber)':'var(--red)'}">${score}</div>
          </div>
          <div style="text-align:center;padding:16px;background:rgba(255,255,255,0.03);border-radius:10px;border:1px solid var(--border)">
            <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;letter-spacing:.8px;margin-bottom:8px">Aset Investasi</div>
            <div style="font-family:var(--font-display);font-size:28px;font-weight:800;color:var(--blue)">${APP.portfolio.length}</div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="flex items-center gap-8 mb-16">
          <span style="font-size:18px">⚠️</span>
          <div class="section-title" style="font-size:15px">Peringatan</div>
        </div>
        ${warnings.length ? warnings.map(w=>`
          <div style="padding:12px;background:rgba(244,63,94,0.06);border:1px solid rgba(244,63,94,0.15);border-radius:8px;margin-bottom:10px;font-size:13px;color:var(--text-secondary)">
            ${w.icon} ${w.text}
          </div>`).join('') : `
          <div style="padding:12px;background:rgba(16,185,129,0.06);border:1px solid rgba(16,185,129,0.15);border-radius:8px;font-size:13px;color:var(--text-secondary)">
            ✅ Tidak ada peringatan. Keuangan Anda aman!
          </div>`}
      </div>

      <div class="card">
        <div class="flex items-center gap-8 mb-16">
          <span style="font-size:18px">💡</span>
          <div class="section-title" style="font-size:15px">Rekomendasi</div>
        </div>
        ${recommendations.map(r=>`
          <div style="padding:12px;background:rgba(16,185,129,0.06);border:1px solid rgba(16,185,129,0.12);border-radius:8px;margin-bottom:10px;font-size:13px;color:var(--text-secondary)">
            ${r.icon} ${r.text}
          </div>`).join('')}
      </div>

      ${topCat.length ? `
      <div class="card" style="grid-column:1/-1">
        <div class="flex items-center gap-8 mb-16">
          <span style="font-size:18px">📂</span>
          <div class="section-title" style="font-size:15px">Kategori Terbesar Bulan Ini</div>
        </div>
        ${topCat.map(([cat,amt])=>{
          const pct = expense > 0 ? Math.round((amt/expense)*100) : 0;
          const c = CATEGORIES[cat]||CATEGORIES.lainnya;
          return `
          <div style="margin-bottom:12px">
            <div style="display:flex;justify-content:space-between;margin-bottom:6px">
              <span style="font-size:13px;color:var(--text-primary)">${c.icon} ${c.label}</span>
              <span style="font-size:13px;font-weight:600;color:var(--text-secondary)">${formatRp(amt)} <span style="color:var(--text-muted)">(${pct}%)</span></span>
            </div>
            <div class="progress-track"><div class="progress-fill amber" style="width:${pct}%"></div></div>
          </div>`;
        }).join('')}
      </div>` : ''}
    </div>`;

  // Responsive fix for insights grid
  const style = document.createElement('style');
  style.textContent = `@media(max-width:700px){.insights-grid{grid-template-columns:1fr !important}}`;
  el.appendChild(style);
}

// ─── SETTINGS ─────────────────────────────────────────────────────────────────
function renderSettings() {
  // Just display static, already in HTML
}

function clearAllData() {
  if (!confirm('Hapus semua data? Tindakan ini tidak dapat dibatalkan.')) return;
  APP.transactions = [];
  APP.budgets = [];
  APP.portfolio = [];
  saveData();
  renderDashboard();
  showToast('Semua data berhasil dihapus.', 'success');
  navigate('dashboard');
}

// ─── MODAL ────────────────────────────────────────────────────────────────────
function openModal(id) {
  document.getElementById(id)?.classList.add('open');
}

function closeModal(id) {
  document.getElementById(id)?.classList.remove('open');
  APP.editingId = null;
}

// Close on backdrop click
document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.remove('open');
    APP.editingId = null;
  }
});

// ─── TOAST ────────────────────────────────────────────────────────────────────
function showToast(msg, type = 'success') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span class="toast-icon">${type==='success'?'✅':'❌'}</span> ${msg}`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

// ─── VOICE INPUT (WEB SPEECH API) ─────────────────────────────────────────────
let recognition;

function initSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  
  if (!SpeechRecognition) {
    showToast('Maaf, browser Anda belum mendukung fitur input suara.', 'error');
    return false;
  }

  recognition = new SpeechRecognition();
  recognition.lang = 'id-ID';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  const btnVoice = document.getElementById('btn-voice');
  const textInput = document.getElementById('ai-text-input');

  recognition.onstart = function() {
    if (btnVoice) btnVoice.classList.add('btn-recording');
    if (textInput) textInput.placeholder = "Mendengarkan... Silakan bicara";
  };

  recognition.onresult = function(event) {
    const transcript = event.results[0][0].transcript;
    if (textInput) {
      textInput.value = transcript;
      handleAIInput();
    }
    showToast('Suara berhasil diproses!', 'success');
  };

  recognition.onerror = function(event) {
    console.error("Speech recognition error:", event.error);
    if (event.error !== 'aborted') {
      showToast('Gagal merekam suara: ' + event.error, 'error');
    }
    resetVoiceUI();
  };

  recognition.onend = function() {
    resetVoiceUI();
  };

  return true;
}

function resetVoiceUI() {
  const btnVoice = document.getElementById('btn-voice');
  const textInput = document.getElementById('ai-text-input');
  if (btnVoice) btnVoice.classList.remove('btn-recording');
  if (textInput) textInput.placeholder = 'Contoh: "beli sate 15 ribu pakai mandiri"…';
}

function startVoiceInput() {
  if (!recognition) {
    const isSupported = initSpeechRecognition();
    if (!isSupported) return;
  }
  
  try {
    recognition.start();
  } catch (e) {
    recognition.stop();
  }
}

// ─── INIT ─────────────────────────────────────────────────────────────────────
function init() {
  loadData();

  // Set date
  const dateEl = document.getElementById('topbar-date');
  if (dateEl) {
    dateEl.textContent = new Date().toLocaleDateString('id-ID', { weekday:'short', day:'numeric', month:'long', year:'numeric' });
  }

  // Nav click
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => navigate(item.dataset.page));
  });

  // Mobile menu
  const mobileBtn = document.getElementById('mobileMenuBtn');
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebarBackdrop');

  mobileBtn?.addEventListener('click', () => {
    sidebar.classList.toggle('open');
    backdrop.classList.toggle('open');
  });

  backdrop?.addEventListener('click', () => {
    sidebar.classList.remove('open');
    backdrop.classList.remove('open');
  });

  // AI input enter key
  document.getElementById('ai-text-input')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') handleAIInput();
  });

  // FAB
  document.getElementById('fab')?.addEventListener('click', () => {
    const activePage = document.querySelector('.page.active')?.id;
    if (activePage === 'page-transactions') openAddTransaction();
    else if (activePage === 'page-portfolio') openAddPortfolio();
    else if (activePage === 'page-budget') openAddBudget();
    else openAddTransaction();
  });

  // Start on dashboard
  navigate('dashboard');
}

document.addEventListener('DOMContentLoaded', init);