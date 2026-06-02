/**
 * Bankroll — app.js
 * Frontend logic: auth, navigation, API calls, rendering
 * Talks to the Node/Express backend at /api/*
 */

// ═══════════════════════════════════════════
// CONFIG — change BASE_URL if your backend
// runs on a different port or domain
// ═══════════════════════════════════════════
const BASE_URL = 'http://localhost:5000/api';

// ═══════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════
let currentUser  = null;
let authToken    = null;

// In-memory fallback data (used when backend is offline / for demo)
const DEMO = {
  customers: [
    { customer_id:'CUS-001', first_name:'John',  last_name:'Doe',   email:'john@Bankroll.com', phone:'+237 677 234 567', account_type:'Savings',      created_at:'2024-01-15', balance:1250000 },
    { customer_id:'CUS-002', first_name:'Marie', last_name:'Ngono', email:'marie@example.com', phone:'+237 699 876 543', account_type:'Current',      created_at:'2024-03-22', balance:890000  },
    { customer_id:'CUS-003', first_name:'Paul',  last_name:'Ateba', email:'paul@example.com',  phone:'+237 655 321 098', account_type:'Fixed Deposit',created_at:'2024-06-10', balance:3200000 },
  ],
  accounts: [
    { account_id:'ACC-4521', account_type:'Savings',       balance:1250000, status:'Active', created_at:'2024-01-15', customer_id:'CUS-001' },
    { account_id:'ACC-8834', account_type:'Current',       balance:890000,  status:'Active', created_at:'2024-03-22', customer_id:'CUS-002' },
    { account_id:'ACC-2209', account_type:'Fixed Deposit', balance:3200000, status:'Active', created_at:'2024-06-10', customer_id:'CUS-003' },
  ],
  transactions: [
    { transaction_id:'TXN-001', transaction_date:'2026-05-28', description:'Salary Credit',        transaction_type:'credit', amount:540000, balance_after:1250000, status:'Completed' },
    { transaction_id:'TXN-002', transaction_date:'2026-05-25', description:'Electricity Bill',     transaction_type:'debit',  amount:35000,  balance_after:710000,  status:'Completed' },
    { transaction_id:'TXN-003', transaction_date:'2026-05-22', description:'Mobile Money Top-up',  transaction_type:'debit',  amount:50000,  balance_after:745000,  status:'Completed' },
    { transaction_id:'TXN-004', transaction_date:'2026-05-18', description:'Transfer from Marie',  transaction_type:'credit', amount:100000, balance_after:795000,  status:'Completed' },
    { transaction_id:'TXN-005', transaction_date:'2026-05-10', description:'Internet Subscription',transaction_type:'debit',  amount:25000,  balance_after:695000,  status:'Completed' },
  ],
  loans: [
    { loan_id:'LN-001', customer_name:'John Doe',   amount:500000,  loan_type:'Personal Loan', interest_rate:'12%', duration:'12 months', status:'Active'  },
    { loan_id:'LN-002', customer_name:'Marie Ngono',amount:2000000, loan_type:'Business Loan', interest_rate:'10%', duration:'24 months', status:'Pending' },
    { loan_id:'LN-003', customer_name:'Paul Ateba', amount:5000000, loan_type:'Mortgage',      interest_rate:'8%',  duration:'120 months',status:'Active'  },
  ]
};

// ═══════════════════════════════════════════
// API HELPER
// ═══════════════════════════════════════════
async function api(method, endpoint, body = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
  const opts = { method, headers };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(`${BASE_URL}${endpoint}`, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}

// ═══════════════════════════════════════════
// AUTH
// ═══════════════════════════════════════════
function switchTab(tab) {
  document.getElementById('tab-login').classList.toggle('active',    tab === 'login');
  document.getElementById('tab-register').classList.toggle('active', tab === 'register');
  document.getElementById('login-form').style.display    = tab === 'login'    ? 'block' : 'none';
  document.getElementById('register-form').style.display = tab === 'register' ? 'block' : 'none';
}

async function handleLogin() {
  const email    = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const msgEl    = document.getElementById('login-msg');

  if (!email || !password) {
    setMsg(msgEl, 'Please enter your email and password.', 'error');
    return;
  }

  try {
    // Try real backend
    const data = await api('POST', '/auth/login', { email, password });
    authToken   = data.token;
    currentUser = data.customer;
    setMsg(msgEl, '', '');
    launchApp();
  } catch (err) {
    // Fallback to demo data
    const user = DEMO.customers.find(c => c.email === email);
    if (user && password === 'password123') {
      currentUser = user;
      setMsg(msgEl, '', '');
      launchApp();
    } else {
      setMsg(msgEl, '⚠ Invalid email or password.', 'error');
    }
  }
}

async function handleRegister() {
  const firstName   = document.getElementById('reg-firstname').value.trim();
  const lastName    = document.getElementById('reg-lastname').value.trim();
  const email       = document.getElementById('reg-email').value.trim();
  const phone       = document.getElementById('reg-phone').value.trim();
  const accountType = document.getElementById('reg-account-type').value;
  const password    = document.getElementById('reg-password').value;
  const confirm     = document.getElementById('reg-confirm').value;
  const msgEl       = document.getElementById('register-msg');

  if (!firstName || !lastName || !email || !phone || !password) {
    setMsg(msgEl, 'Please fill in all fields.', 'error'); return;
  }
  if (password !== confirm) {
    setMsg(msgEl, 'Passwords do not match.', 'error'); return;
  }
  if (password.length < 8) {
    setMsg(msgEl, 'Password must be at least 8 characters.', 'error'); return;
  }

  try {
    // Try real backend
    const data = await api('POST', '/auth/register', { firstName, lastName, email, phone, accountType, password });
    authToken   = data.token;
    currentUser = data.customer;
    setMsg(msgEl, '✓ Account created! Signing you in…', 'success');
    setTimeout(launchApp, 900);
  } catch (err) {
    // Fallback demo register
    if (DEMO.customers.find(c => c.email === email)) {
      setMsg(msgEl, 'Email already registered.', 'error'); return;
    }
    const id  = 'CUS-00' + (DEMO.customers.length + 1);
    const now = new Date().toISOString().split('T')[0];
    const newUser = { customer_id:id, first_name:firstName, last_name:lastName, email, phone, account_type:accountType, created_at:now, balance:0 };
    DEMO.customers.push(newUser);
    DEMO.accounts.push({ account_id:'ACC-'+Math.floor(Math.random()*9000+1000), account_type:accountType, balance:0, status:'Active', created_at:now, customer_id:id });
    currentUser = newUser;
    setMsg(msgEl, '✓ Account created! Signing you in…', 'success');
    setTimeout(launchApp, 900);
  }
}

function handleLogout() {
  currentUser = null;
  authToken   = null;
  document.getElementById('app').style.display = 'none';
  document.getElementById('auth-screen').style.display = 'flex';
  document.getElementById('login-msg').textContent = '';
}

function launchApp() {
  document.getElementById('auth-screen').style.display = 'none';
  document.getElementById('app').style.display = 'block';
  renderAll();
}

function togglePw(inputId, btn) {
  const inp = document.getElementById(inputId);
  if (inp.type === 'password') { inp.type = 'text'; btn.textContent = '🙈'; }
  else                         { inp.type = 'password'; btn.textContent = '👁'; }
}

// ═══════════════════════════════════════════
// NAVIGATION
// ═══════════════════════════════════════════
function navigate(page, clickedEl) {
  // Hide all pages
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + page).classList.add('active');

  // Sidebar nav active state
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.querySelectorAll(`.nav-item[data-page="${page}"]`).forEach(n => n.classList.add('active'));

  // Bottom nav active state
  document.querySelectorAll('.bn-item').forEach(n => n.classList.remove('active'));
  document.querySelectorAll(`.bn-item[data-page="${page}"]`).forEach(n => n.classList.add('active'));

  closeSidebar();
}

// ═══════════════════════════════════════════
// SIDEBAR (mobile)
// ═══════════════════════════════════════════
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('sidebar-overlay').classList.toggle('show');
}
function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-overlay').classList.remove('show');
}

// ═══════════════════════════════════════════
// RENDER ALL
// ═══════════════════════════════════════════
async function renderAll() {
  const u = currentUser;

  // Avatars & names
  const initials = (u.first_name[0] + u.last_name[0]).toUpperCase();
  document.getElementById('sidebar-avatar').textContent = initials;
  document.getElementById('mobile-avatar').textContent  = initials;
  document.getElementById('sidebar-name').textContent   = `${u.first_name} ${u.last_name}`;
  document.getElementById('dash-name').textContent      = u.first_name;
  document.getElementById('dash-date').textContent      = new Date().toLocaleDateString('en-GB', { weekday:'long', year:'numeric', month:'long', day:'numeric' });

  // Balance
  document.getElementById('stat-balance').textContent  = fmt(u.balance || 0);
  document.getElementById('balance-display').textContent = fmt(u.balance || 0);
  document.getElementById('balance-name').textContent  = `${u.first_name} ${u.last_name}`;
  document.getElementById('balance-type').textContent  = u.account_type || '—';

  // Load data (backend or demo)
  await loadCustomers();
  await loadAccounts();
  await loadTransactions();
  await loadLoans();

  // Reports counters
  document.getElementById('rep-customers').textContent = DEMO.customers.length;
  document.getElementById('rep-accounts').textContent  = DEMO.accounts.length;
  document.getElementById('rep-txns').textContent      = DEMO.transactions.length;
  document.getElementById('stat-txn').textContent      = DEMO.transactions.length;
}

// ═══════════════════════════════════════════
// LOAD & RENDER — CUSTOMERS
// ═══════════════════════════════════════════
async function loadCustomers() {
  try {
    const data = await api('GET', '/customers');
    DEMO.customers = data;
  } catch (_) { /* use demo */ }
  renderCustomers();
}

function renderCustomers(filter = '') {
  const list = filter
    ? DEMO.customers.filter(c => `${c.first_name} ${c.last_name} ${c.email}`.toLowerCase().includes(filter.toLowerCase()))
    : DEMO.customers;

  document.getElementById('customers-table').innerHTML = list.map(c => `
    <tr>
      <td><code>${c.customer_id}</code></td>
      <td><strong>${c.first_name} ${c.last_name}</strong></td>
      <td>${c.email}</td>
      <td>${c.phone}</td>
      <td><span class="badge badge-gold">${c.account_type}</span></td>
      <td>${fmtDate(c.created_at)}</td>
      <td>
        <button class="btn-sm btn-outline" style="margin-right:6px" onclick="viewCustomer('${c.customer_id}')">View</button>
        <button class="btn-sm btn-danger" onclick="deleteCustomer('${c.customer_id}')">Delete</button>
      </td>
    </tr>`).join('');
}
function filterCustomers(v) { renderCustomers(v); }

// ═══════════════════════════════════════════
// LOAD & RENDER — ACCOUNTS
// ═══════════════════════════════════════════
async function loadAccounts() {
  try {
    const data = await api('GET', '/accounts');
    DEMO.accounts = data;
  } catch (_) { /* use demo */ }
  renderAccounts();
}

function renderAccounts() {
  const acc = DEMO.accounts.find(a => a.customer_id === currentUser.customer_id);
  document.getElementById('account-no-display').textContent = acc ? acc.account_id : '—';

  // Populate transfer "from" dropdown
  const sel = document.getElementById('tf-from');
  sel.innerHTML = DEMO.accounts
    .filter(a => a.customer_id === currentUser.customer_id)
    .map(a => `<option value="${a.account_id}">${a.account_id} — ${a.account_type} (${fmt(a.balance)})</option>`)
    .join('') || '<option>No accounts found</option>';

  document.getElementById('accounts-table').innerHTML = DEMO.accounts.map(a => `
    <tr>
      <td><code>${a.account_id}</code></td>
      <td>${a.account_type}</td>
      <td><strong>${fmt(a.balance)}</strong></td>
      <td><span class="badge badge-green">${a.status}</span></td>
      <td>${fmtDate(a.created_at)}</td>
      <td><button class="btn-sm btn-outline" onclick="viewAccount('${a.account_id}')">Details</button></td>
    </tr>`).join('');
}

// ═══════════════════════════════════════════
// LOAD & RENDER — TRANSACTIONS
// ═══════════════════════════════════════════
async function loadTransactions() {
  try {
    const data = await api('GET', '/transactions');
    DEMO.transactions = data;
  } catch (_) { /* use demo */ }
  renderTransactions();
  renderActivity();
}

function renderTransactions(filter = '') {
  const list = filter
    ? DEMO.transactions.filter(t => t.description.toLowerCase().includes(filter.toLowerCase()))
    : DEMO.transactions;

  document.getElementById('txn-table').innerHTML = list.map(t => `
    <tr>
      <td>${fmtDate(t.transaction_date)}</td>
      <td>${t.description}</td>
      <td><span class="badge ${t.transaction_type === 'credit' ? 'badge-green' : 'badge-red'}">${t.transaction_type.toUpperCase()}</span></td>
      <td><strong style="color:${t.transaction_type==='credit'?'var(--green)':'var(--red)'}">${t.transaction_type==='credit'?'+':'-'}${fmt(t.amount)}</strong></td>
      <td>${fmt(t.balance_after)}</td>
      <td><span class="badge badge-blue">${t.status}</span></td>
    </tr>`).join('');
}
function filterTxn(v) { renderTransactions(v); }

function renderActivity() {
  document.getElementById('recent-activity').innerHTML = DEMO.transactions.slice(0, 6).map(t => `
    <div class="activity-item">
      <div class="activity-dot ${t.transaction_type}">${t.transaction_type === 'credit' ? '↓' : '↑'}</div>
      <div class="activity-info">
        <p class="ai-title">${t.description}</p>
        <p class="ai-sub">${fmtDate(t.transaction_date)}</p>
      </div>
      <div class="activity-amount ${t.transaction_type}">${t.transaction_type==='credit'?'+':'-'}${fmt(t.amount)}</div>
    </div>`).join('');
}

// ═══════════════════════════════════════════
// LOAD & RENDER — LOANS
// ═══════════════════════════════════════════
async function loadLoans() {
  try {
    const data = await api('GET', '/loans');
    DEMO.loans = data;
  } catch (_) { /* use demo */ }
  renderLoans();
}

function renderLoans() {
  document.getElementById('loans-table').innerHTML = DEMO.loans.map(l => `
    <tr>
      <td><code>${l.loan_id}</code></td>
      <td>${l.customer_name}</td>
      <td>${fmt(l.amount)}</td>
      <td>${l.loan_type}</td>
      <td>${l.interest_rate}</td>
      <td>${l.duration}</td>
      <td><span class="badge ${l.status==='Active'?'badge-green':'badge-gold'}">${l.status}</span></td>
    </tr>`).join('');
}

// ═══════════════════════════════════════════
// ACTIONS
// ═══════════════════════════════════════════
async function addCustomer() {
  const firstName   = document.getElementById('mc-first').value.trim();
  const lastName    = document.getElementById('mc-last').value.trim();
  const email       = document.getElementById('mc-email').value.trim();
  const phone       = document.getElementById('mc-phone').value.trim();
  const accountType = document.getElementById('mc-type').value;
  if (!firstName || !lastName || !email) { showToast('Please fill all required fields', 'error'); return; }

  try {
    await api('POST', '/customers', { firstName, lastName, email, phone, accountType });
    await loadCustomers();
  } catch (_) {
    // Demo fallback
    const id  = 'CUS-00' + (DEMO.customers.length + 1);
    const now = new Date().toISOString().split('T')[0];
    DEMO.customers.push({ customer_id:id, first_name:firstName, last_name:lastName, email, phone, account_type:accountType, created_at:now, balance:0 });
    DEMO.accounts.push({ account_id:'ACC-'+Math.floor(Math.random()*9000+1000), account_type:accountType, balance:0, status:'Active', created_at:now, customer_id:id });
    renderCustomers(); renderAccounts();
    document.getElementById('rep-customers').textContent = DEMO.customers.length;
  }
  closeModal('modal-add-customer');
  showToast(`Customer ${firstName} ${lastName} added!`, 'success');
}

async function deleteCustomer(id) {
  if (!confirm('Delete this customer? This action cannot be undone.')) return;
  try {
    await api('DELETE', `/customers/${id}`);
  } catch (_) {
    DEMO.customers = DEMO.customers.filter(c => c.customer_id !== id);
    DEMO.accounts  = DEMO.accounts.filter(a => a.customer_id !== id);
  }
  renderCustomers(); renderAccounts();
  document.getElementById('rep-customers').textContent = DEMO.customers.length;
  showToast('Customer removed');
}

function viewCustomer(id) {
  const c = DEMO.customers.find(c => c.customer_id === id);
  if (c) showToast(`${c.first_name} ${c.last_name} — ${c.email}`);
}
function viewAccount(id) {
  const a = DEMO.accounts.find(a => a.account_id === id);
  if (a) showToast(`${a.account_id}: ${a.account_type} — Balance ${fmt(a.balance)}`);
}

async function addTransaction() {
  const description = document.getElementById('mt-desc').value.trim();
  const type        = document.getElementById('mt-type').value;
  const amount      = parseFloat(document.getElementById('mt-amount').value);
  if (!description || !amount || amount <= 0) { showToast('Fill all fields with valid values', 'error'); return; }

  try {
    await api('POST', '/transactions', { description, transactionType: type, amount, accountId: DEMO.accounts.find(a=>a.customer_id===currentUser.customer_id)?.account_id });
    await loadTransactions();
  } catch (_) {
    if (type === 'debit' && amount > (currentUser.balance || 0)) { showToast('Insufficient funds', 'error'); return; }
    if (type === 'debit') currentUser.balance -= amount; else currentUser.balance += amount;
    DEMO.transactions.unshift({ transaction_id:'TXN-00'+(DEMO.transactions.length+1), transaction_date:new Date().toISOString().split('T')[0], description, transaction_type:type, amount, balance_after:currentUser.balance || 0, status:'Completed' });
    renderTransactions(); renderActivity();
    document.getElementById('stat-balance').textContent  = fmt(currentUser.balance || 0);
    document.getElementById('balance-display').textContent = fmt(currentUser.balance || 0);
    document.getElementById('stat-txn').textContent = DEMO.transactions.length;
    document.getElementById('rep-txns').textContent = DEMO.transactions.length;
  }
  closeModal('modal-new-txn');
  showToast('Transaction recorded!', 'success');
}

async function openAccount() {
  const accountType = document.getElementById('na-type').value;
  const deposit     = parseFloat(document.getElementById('na-deposit').value) || 0;
  try {
    await api('POST', '/accounts', { accountType, initialDeposit: deposit, customerId: currentUser.customer_id });
    await loadAccounts();
  } catch (_) {
    const id  = 'ACC-' + Math.floor(Math.random()*9000+1000);
    const now = new Date().toISOString().split('T')[0];
    DEMO.accounts.push({ account_id:id, account_type:accountType, balance:deposit, status:'Active', created_at:now, customer_id:currentUser.customer_id });
    renderAccounts();
    document.getElementById('rep-accounts').textContent = DEMO.accounts.length;
  }
  closeModal('modal-new-account');
  showToast(`${accountType} account opened!`, 'success');
}

async function applyLoan() {
  const loanType = document.getElementById('ln-type').value;
  const amount   = parseFloat(document.getElementById('ln-amount').value);
  const duration = document.getElementById('ln-duration').value;
  const purpose  = document.getElementById('ln-purpose').value.trim();
  if (!amount || !duration) { showToast('Please fill all fields', 'error'); return; }

  try {
    await api('POST', '/loans', { loanType, amount, duration, purpose, customerId: currentUser.customer_id });
    await loadLoans();
  } catch (_) {
    DEMO.loans.push({ loan_id:'LN-00'+(DEMO.loans.length+1), customer_name:`${currentUser.first_name} ${currentUser.last_name}`, amount, loan_type:loanType, interest_rate:'12%', duration:`${duration} months`, status:'Pending' });
    renderLoans();
  }
  closeModal('modal-loan');
  showToast('Loan application submitted!', 'success');
}

async function doQuickTransfer() {
  const toAccount   = document.getElementById('qt-account').value.trim();
  const amount      = parseFloat(document.getElementById('qt-amount').value);
  const description = document.getElementById('qt-desc').value.trim() || 'Transfer';
  if (!toAccount || !amount || amount <= 0) { showToast('Enter account number and amount', 'error'); return; }
  if (amount > (currentUser.balance || 0)) { showToast('Insufficient funds', 'error'); return; }
  await performTransfer(toAccount, amount, description);
  ['qt-account','qt-amount','qt-desc'].forEach(id => document.getElementById(id).value = '');
}

async function submitTransfer() {
  const toAccount   = document.getElementById('tf-to').value.trim();
  const amount      = parseFloat(document.getElementById('tf-amount').value);
  const description = document.getElementById('tf-note').value.trim() || 'Transfer';
  if (!toAccount || !amount || amount <= 0) { showToast('Please fill all fields', 'error'); return; }
  if (amount > (currentUser.balance || 0)) { showToast('Insufficient funds', 'error'); return; }
  await performTransfer(toAccount, amount, description);
  ['tf-to','tf-amount','tf-note'].forEach(id => document.getElementById(id).value = '');
}

async function performTransfer(toAccount, amount, description) {
  try {
    await api('POST', '/transactions/transfer', {
      fromAccountId: DEMO.accounts.find(a => a.customer_id === currentUser.customer_id)?.account_id,
      toAccountId: toAccount,
      amount,
      description
    });
    await loadTransactions();
    currentUser.balance -= amount;
  } catch (_) {
    currentUser.balance -= amount;
    DEMO.transactions.unshift({ transaction_id:'TXN-00'+(DEMO.transactions.length+1), transaction_date:new Date().toISOString().split('T')[0], description:`${description} → ${toAccount}`, transaction_type:'debit', amount, balance_after:currentUser.balance||0, status:'Completed' });
    renderTransactions(); renderActivity();
  }
  document.getElementById('stat-balance').textContent   = fmt(currentUser.balance || 0);
  document.getElementById('balance-display').textContent = fmt(currentUser.balance || 0);
  document.getElementById('stat-txn').textContent = DEMO.transactions.length;
  showToast(`${fmt(amount)} sent to ${toAccount}`, 'success');
}

// ═══════════════════════════════════════════
// MODALS
// ═══════════════════════════════════════════
function openModal(id) {
  document.getElementById(id).classList.add('show');
  document.body.style.overflow = 'hidden';
}
function closeModal(id) {
  document.getElementById(id).classList.remove('show');
  document.body.style.overflow = '';
}

// Close modal on overlay click
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', e => {
      if (e.target === overlay) closeModal(overlay.id);
    });
  });

  // Set today's date
  document.getElementById('dash-date').textContent = new Date().toLocaleDateString('en-GB', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });
});

// ═══════════════════════════════════════════
// TOAST
// ═══════════════════════════════════════════
let toastTimer;
function showToast(msg, type = '') {
  const toast = document.getElementById('toast');
  const icon  = type === 'success' ? '✓ ' : type === 'error' ? '✕ ' : 'ℹ ';
  toast.textContent = icon + msg;
  toast.className   = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3500);
}

// ═══════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════
function fmt(n) {
  return 'XAF ' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 0 });
}

function fmtDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return isNaN(date) ? d : date.toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' });
}

function setMsg(el, msg, type) {
  el.textContent = msg;
  el.className   = `form-msg ${type}`;
}
