/* =============================================
   NEU LIBRARY PORTAL — app.js
   Connected to Firebase Auth + Firestore
   ============================================= */

// =============================================
// FIREBASE SETUP
// =============================================

const firebaseConfig = {
  apiKey: "AIzaSyCUnp1aI5VmdWsNlO2Q38v8KMB1_pj3fjE",
  authDomain: "neu-library-portal-738bb.firebaseapp.com",
  projectId: "neu-library-portal-738bb",
  storageBucket: "neu-library-portal-738bb.firebasestorage.app",
  messagingSenderId: "893905971210",
  appId: "1:893905971210:web:3acbc7d43d8046e5f197f3"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db   = firebase.firestore();

// =============================================
// ADMIN EMAILS
// =============================================

const ADMIN_EMAILS = ['jcesperanza@neu.edu.ph', 'admin@neu.edu.ph', 'jeiameycantere@gmail.com'];

// =============================================
// SEED DATA
// =============================================

const SEED_STUDENTS = [
  { id: '2024-00123', name: 'Juan Dela Cruz',   course: 'BSIT', year: 3, borrowed: 3, status: 'active',  email: 'juan.delacruz@neu.edu.ph' },
  { id: '2024-00145', name: 'Ana Marie Santos', course: 'BSCS', year: 2, borrowed: 1, status: 'active',  email: 'ana.santos@neu.edu.ph' },
  { id: '2023-00891', name: 'Ramon Cruz',        course: 'BSBA', year: 4, borrowed: 0, status: 'active',  email: 'ramon.cruz@neu.edu.ph' },
  { id: '2024-00217', name: 'Liza Reyes',        course: 'BSED', year: 1, borrowed: 2, status: 'blocked', email: 'liza.reyes@neu.edu.ph' },
  { id: '2022-01023', name: 'Jose Torres',       course: 'BSIT', year: 4, borrowed: 3, status: 'active',  email: 'jose.torres@neu.edu.ph' },
  { id: '2023-00558', name: 'Maria Flores',      course: 'BSN',  year: 3, borrowed: 1, status: 'active',  email: 'maria.flores@neu.edu.ph' },
  { id: '2024-00389', name: 'Carlos Bautista',   course: 'BSCE', year: 2, borrowed: 2, status: 'active',  email: 'carlos.bautista@neu.edu.ph' },
  { id: '2023-00712', name: 'Patricia Garcia',   course: 'BSCS', year: 3, borrowed: 0, status: 'blocked', email: 'patricia.garcia@neu.edu.ph' },
  { id: '2022-00934', name: 'Miguel Villanueva', course: 'BSIT', year: 4, borrowed: 1, status: 'active',  email: 'miguel.villanueva@neu.edu.ph' },
  { id: '2024-00056', name: 'Sofia Aquino',      course: 'BSBA', year: 1, borrowed: 0, status: 'active',  email: 'sofia.aquino@neu.edu.ph' },
];

const SEED_BOOKS = [
  { title: 'Introduction to Algorithms', author: 'Cormen et al.',  icon: '📘', available: true,  category: 'CS' },
  { title: 'Database Systems',           author: 'Ramakrishnan',   icon: '💾', available: true,  category: 'CS' },
  { title: 'Computer Networks',          author: 'Tanenbaum',      icon: '🌐', available: false, category: 'IT' },
  { title: 'Calculus Vol. 2',            author: 'Stewart',        icon: '📐', available: true,  category: 'Math' },
  { title: 'Data Structures',            author: 'Goodrich',       icon: '🌳', available: false, category: 'CS' },
  { title: 'Network Security',           author: 'Stallings',      icon: '🔐', available: true,  category: 'IT' },
  { title: 'Discrete Mathematics',       author: 'Rosen',          icon: '🔢', available: true,  category: 'Math' },
  { title: 'Operating Systems',          author: 'Silberschatz',   icon: '💻', available: true,  category: 'CS' },
  { title: 'Software Engineering',       author: 'Sommerville',    icon: '⚙️', available: false, category: 'IT' },
  { title: 'Principles of Management',  author: 'Robbins',        icon: '📋', available: true,  category: 'Business' },
  { title: 'Human Anatomy',             author: 'Tortora',        icon: '🫁', available: true,  category: 'Nursing' },
  { title: 'Structural Analysis',        author: 'Hibbeler',      icon: '🏗️', available: false, category: 'CE' },
];

// =============================================
// STATE
// =============================================

let currentUser    = null;
let currentRole    = 'student';
let allStudents    = [];
let allBooks       = [];
let modalStudentId = null;
let sidebarOpen    = true;
let unsubStudents  = null;
let loginIntentional = false; // ← only true after user clicks a login button

let searchFilter = '';
let courseFilter = '';
let statusFilter = '';

// =============================================
// FIREBASE AUTH STATE OBSERVER
// =============================================

auth.onAuthStateChanged(async user => {
  const loading = document.getElementById('loading-screen');
  if (loading) loading.style.display = 'none';

  // VISITOR — never go to dashboard, always stay on login page
  if (currentRole === 'visitor') {
    if (user) await auth.signOut();
    document.getElementById('login-page').style.display = 'flex';
    document.getElementById('app').style.display        = 'none';
    return;
  }

  if (user) {
    // Only proceed if user intentionally clicked a login button
    if (!loginIntentional) {
      await auth.signOut();
      document.getElementById('login-page').style.display = 'flex';
      document.getElementById('app').style.display        = 'none';
      return;
    }

    currentUser = user;

    const emailIsAdmin = ADMIN_EMAILS.includes(user.email);
    const tabIsAdmin   = currentRole === 'admin';

    if (emailIsAdmin) {
      currentRole = 'admin';
    } else if (tabIsAdmin) {
      await auth.signOut();
      loginIntentional = false;
      showLoginError('This email is not authorized as an administrator.');
      return;
    } else {
      currentRole = 'student';
    }

    loginIntentional = false;
    await seedFirestoreIfEmpty();
    startApp();
  } else {
    document.getElementById('login-page').style.display = 'flex';
    document.getElementById('app').style.display        = 'none';
  }
});

// =============================================
// SEED FIRESTORE
// =============================================

async function seedFirestoreIfEmpty() {
  try {
    const snap = await db.collection('students').limit(1).get();
    if (!snap.empty) return;
    const batch = db.batch();
    SEED_STUDENTS.forEach(s => batch.set(db.collection('students').doc(s.id), s));
    SEED_BOOKS.forEach((b, i) => batch.set(db.collection('books').doc('book-' + (i + 1)), b));
    await batch.commit();
  } catch (e) {
    console.warn('Seed skipped:', e.message);
  }
}

// =============================================
// AUTH
// =============================================

function setRole(role) {
  currentRole = role;
  document.querySelectorAll('.role-tab').forEach(function(t, i) {
    t.classList.toggle('active',
      (i === 0 && role === 'student') ||
      (i === 1 && role === 'admin')   ||
      (i === 2 && role === 'visitor')
    );
  });
  var emailFields   = document.getElementById('email-fields');
  var visitorFields = document.getElementById('visitor-fields');
  var googleDiv     = document.getElementById('google-divider');
  var googleBtn     = document.getElementById('google-login-btn');
  var loginBtn      = document.getElementById('email-login-btn');
  if (role === 'visitor') {
    if (emailFields)   emailFields.style.display   = 'none';
    if (visitorFields) visitorFields.style.display = 'block';
    if (googleDiv)     googleDiv.style.display     = 'none';
    if (googleBtn)     googleBtn.style.display     = 'none';
    if (loginBtn)      loginBtn.textContent        = 'Log My Visit';
    // Reset intentional flag so cached session can't auto-redirect
    loginIntentional = false;
    // Sign out any existing session
    auth.signOut().then(function() {
      // Make sure we stay on login page after signout
      document.getElementById('login-page').style.display = 'flex';
      document.getElementById('app').style.display        = 'none';
      document.getElementById('visitor-success') && (document.getElementById('visitor-success').style.display = 'none');
    });
  } else {
    if (emailFields)   emailFields.style.display   = 'block';
    if (visitorFields) visitorFields.style.display = 'none';
    if (googleDiv)     googleDiv.style.display     = 'flex';
    if (googleBtn)     googleBtn.style.display     = 'flex';
    if (loginBtn)      loginBtn.textContent        = 'Sign In';
  }
}

async function doLogin() {
  if (currentRole === 'visitor') { logVisitorAndShowSuccess(); return; }
  var emailEl = document.getElementById('login-email');
  var passEl  = document.getElementById('login-pass');
  var email   = emailEl ? emailEl.value.trim() : '';
  var pass    = passEl  ? passEl.value : '';
  if (!email || !pass) { showLoginError('Please enter your email and password.'); return; }
  var btn = document.getElementById('email-login-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Signing in...'; }
  var errEl = document.getElementById('login-error');
  if (errEl) errEl.style.display = 'none';
  loginIntentional = true;
  try {
    await auth.signInWithEmailAndPassword(email, pass);
  } catch (e) {
    loginIntentional = false;
    showLoginError(friendlyError(e.code));
    if (btn) { btn.disabled = false; btn.textContent = 'Sign In'; }
  }
}

async function googleLogin() {
  const btn = document.getElementById('google-login-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="google-icon"></span> Connecting...'; }
  loginIntentional = true;
  try {
    const provider = new firebase.auth.GoogleAuthProvider();
    await auth.signInWithPopup(provider);
  } catch (e) {
    loginIntentional = false;
    if (e.code === 'auth/unauthorized-domain') {
      showLoginError('⚠️ Domain not authorized. Open via Live Server (not file://) and add localhost to Firebase Authorized Domains.');
    } else if (e.code === 'auth/popup-blocked') {
      showLoginError('🚫 Popup blocked by browser. Allow popups for this site and try again.');
    } else if (e.code === 'auth/popup-closed-by-user') {
      showLoginError('Sign-in was cancelled. Please try again.');
    } else {
      showLoginError('Google Sign-In failed: ' + (e.code || e.message));
    }
    if (btn) { btn.disabled = false; btn.innerHTML = '<span class="google-icon"></span> Connect with Google'; }
  }
}

async function doLogout() {
  if (unsubStudents) unsubStudents();
  if (unsubVisits)   unsubVisits();
  await auth.signOut();
  document.getElementById('login-page').style.display = 'flex';
  document.getElementById('app').style.display        = 'none';
  var overlay = document.getElementById('blocked-overlay');
  if (overlay) overlay.classList.remove('active');
  var visitorSuccess = document.getElementById('visitor-success');
  if (visitorSuccess) visitorSuccess.style.display = 'none';
  // Reset login form
  var emailEl = document.getElementById('login-email');
  var passEl  = document.getElementById('login-pass');
  var errEl   = document.getElementById('login-error');
  var btn     = document.getElementById('email-login-btn');
  var gBtn    = document.getElementById('google-login-btn');
  if (emailEl) emailEl.value = '';
  if (passEl)  passEl.value  = '';
  if (errEl)   errEl.style.display = 'none';
  if (btn)     { btn.disabled = false; btn.textContent = 'Sign In'; }
  if (gBtn)    { gBtn.disabled = false; gBtn.innerHTML = '<span class="google-icon"></span> Connect with Google'; }
  setRole('student');
}

function friendlyError(code) {
  const map = {
    'auth/user-not-found':      'No account found with that email.',
    'auth/wrong-password':      'Incorrect password.',
    'auth/invalid-email':       'Invalid email address.',
    'auth/too-many-requests':   'Too many attempts. Try again later.',
    'auth/popup-closed-by-user':'Sign-in was cancelled.',
  };
  return map[code] || 'Sign-in failed. Please try again.';
}

function showLoginError(msg) {
  const el = document.getElementById('login-error');
  if (el) { el.textContent = msg; el.style.display = 'block'; }
  // Make sure login page is visible (Google popup may have hidden it)
  document.getElementById('login-page').style.display = 'flex';
  document.getElementById('app').style.display = 'none';
  // Reset buttons
  const btn  = document.getElementById('email-login-btn');
  const gBtn = document.getElementById('google-login-btn');
  if (btn)  { btn.disabled  = false; btn.textContent = currentRole === 'visitor' ? 'Log My Visit' : 'Sign In'; }
  if (gBtn) { gBtn.disabled = false; gBtn.innerHTML  = '<span class="google-icon"></span> Connect with Google'; }
}

// =============================================
// APP INIT
// =============================================

function startApp() {
  document.getElementById('login-page').style.display = 'none';
  document.getElementById('app').style.display        = 'block';

  const name     = currentUser.displayName || currentUser.email.split('@')[0];
  const initials = name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

  const avatarEl = document.getElementById('nav-avatar');
  if (currentUser.photoURL)
    avatarEl.innerHTML = '<img src="' + currentUser.photoURL + '" style="width:100%;height:100%;object-fit:cover;border-radius:50%">';
  else
    avatarEl.textContent = initials;

  document.getElementById('nav-name').textContent = name;
  document.getElementById('nav-role').textContent = currentRole === 'admin' ? 'Administrator' : 'Student';

  buildNav();
  subscribeToStudents();
  loadBooks();
  if (currentRole === 'admin') { subscribeToVisits(); populateAdminProfile(); }

  navigateTo(currentRole === 'admin' ? 'dashboard' : 'my-dashboard');
}

// =============================================
// FIRESTORE LISTENERS
// =============================================

function subscribeToStudents() {
  if (unsubStudents) unsubStudents();
  unsubStudents = db.collection('students').onSnapshot(snap => {
    allStudents = snap.docs.map(d => Object.assign({ firestoreId: d.id }, d.data()));
    applyFilters();
    updateDashboardStats();
    renderCourseBars();
    if (currentRole === 'student') populateStudentProfile();
    renderRecentStudents();
  }, err => showToast('Firestore error: ' + err.message));
}

async function loadBooks() {
  try {
    const snap = await db.collection('books').get();
    allBooks = snap.docs.map(d => Object.assign({ firestoreId: d.id }, d.data()));
    renderBooksGrid('admin-books-grid');
    renderBooksGrid('student-books-grid');
    updateDashboardStats();
  } catch (e) {
    console.error('Books load error:', e);
  }
}

// =============================================
// DASHBOARD STATS
// =============================================

function updateDashboardStats() {
  const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setEl('stat-students', allStudents.length);
  setEl('stat-books',    allBooks.length || '—');
  setEl('stat-borrowed', allStudents.reduce((a, s) => a + (s.borrowed || 0), 0));
  setEl('stat-blocked',  allStudents.filter(s => s.status === 'blocked').length);
}

// =============================================
// NAVIGATION
// =============================================

function buildNav() {
  const nav = document.getElementById('sidebar-nav');

  const adminNav =
    '<div class="nav-section-label">Main</div>' +
    '<div class="nav-item active" onclick="navigateTo(\'dashboard\')" data-view="dashboard"><span class="nav-icon">🏠</span> Dashboard</div>' +
    '<div class="nav-item" onclick="navigateTo(\'students\')" data-view="students"><span class="nav-icon">👥</span> Students <span class="nav-badge" id="students-nav-badge">' + allStudents.length + '</span></div>' +
    '<div class="nav-item" onclick="navigateTo(\'books\')" data-view="books"><span class="nav-icon">📚</span> Book Inventory</div>' +
    '<div class="nav-item" onclick="navigateTo(\'visitors\')" data-view="visitors"><span class="nav-icon">📋</span> Visitor Log</div>' +
    '<div class="nav-section-label">Reports</div>' +
    '<div class="nav-item" onclick="navigateTo(\'reports\')" data-view="reports"><span class="nav-icon">📊</span> Reports</div>' +
    '<div class="nav-section-label">Account</div>' +
    '<div class="nav-item" onclick="navigateTo(\'admin-profile\')" data-view="admin-profile"><span class="nav-icon">👤</span> My Profile</div>';

  const studentNav =
    '<div class="nav-section-label">My Library</div>' +
    '<div class="nav-item active" onclick="navigateTo(\'my-dashboard\')" data-view="my-dashboard"><span class="nav-icon">🏠</span> Dashboard</div>' +
    '<div class="nav-item" onclick="navigateTo(\'browse\')" data-view="browse"><span class="nav-icon">🔍</span> Browse Books</div>' +
    '<div class="nav-section-label">Account</div>' +
    '<div class="nav-item" onclick="navigateTo(\'profile\')" data-view="profile"><span class="nav-icon">👤</span> My Profile</div>';

  nav.innerHTML = currentRole === 'admin' ? adminNav : studentNav;
}

function navigateTo(viewId) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  const target = document.getElementById('view-' + viewId);
  if (target) target.classList.add('active');
  document.querySelectorAll('.nav-item').forEach(item =>
    item.classList.toggle('active', item.getAttribute('data-view') === viewId));
  const titles = {
    'dashboard':'Dashboard','students':'Students','books':'Book Inventory',
    'visitors':'Visitor Log','reports':'Reports','admin-profile':'My Profile',
    'my-dashboard':'My Library','browse':'Browse Books','profile':'My Profile'
  };
  document.getElementById('topbar-title').textContent = titles[viewId] || 'NEU Library';
  if (window.innerWidth < 900) closeSidebar();
}

// =============================================
// SIDEBAR
// =============================================

function toggleSidebar() {
  sidebarOpen = !sidebarOpen;
  document.getElementById('sidebar').classList.toggle('collapsed', !sidebarOpen);
  document.getElementById('topbar').classList.toggle('full-width', !sidebarOpen);
  document.getElementById('main-content').classList.toggle('full-width', !sidebarOpen);
  document.getElementById('sidebar-overlay').classList.toggle('active', sidebarOpen && window.innerWidth < 900);
}

function closeSidebar() {
  sidebarOpen = false;
  document.getElementById('sidebar').classList.add('collapsed');
  document.getElementById('topbar').classList.add('full-width');
  document.getElementById('main-content').classList.add('full-width');
  document.getElementById('sidebar-overlay').classList.remove('active');
}

// =============================================
// STUDENTS TABLE
// =============================================

function renderStudentsTable(data) {
  const tbody = document.getElementById('students-tbody');
  if (!data.length) {
    tbody.innerHTML = '<tr><td colspan="6"><div class="empty-state"><div class="empty-icon">🔍</div><p>No students found.</p></div></td></tr>';
    return;
  }
  tbody.innerHTML = data.map(s => {
    const ini = s.name.split(' ').map(w => w[0]).join('').slice(0, 2);
    const yr  = ['st','nd','rd','th'][Math.min(s.year - 1, 3)];
    const bb  = s.status === 'active'
      ? '<button class="action-btn block-btn" onclick="toggleBlock(\'' + s.id + '\')">Block</button>'
      : '<button class="action-btn unblock-btn" onclick="toggleBlock(\'' + s.id + '\')">Unblock</button>';
    return '<tr>' +
      '<td><div class="student-cell"><div class="student-avatar">' + ini + '</div><div>' +
      '<div class="student-name">' + s.name + '</div><div class="student-id">' + s.id + '</div></div></div></td>' +
      '<td><span class="course-badge">' + s.course + '</span></td>' +
      '<td>' + s.year + yr + ' Year</td>' +
      '<td>' + (s.borrowed || 0) + ' / 3</td>' +
      '<td><span class="status-badge ' + s.status + '"><span class="status-dot"></span>' + s.status.charAt(0).toUpperCase() + s.status.slice(1) + '</span></td>' +
      '<td><div class="action-btns"><button class="action-btn view-btn" onclick="openStudentModal(\'' + s.id + '\')">View</button>' + bb + '</div></td>' +
      '</tr>';
  }).join('');
}

// =============================================
// BLOCK / UNBLOCK — Firestore
// =============================================

async function toggleBlock(studentId) {
  const s = allStudents.find(x => x.id === studentId);
  if (!s) return;
  const newStatus = s.status === 'active' ? 'blocked' : 'active';
  try {
    await db.collection('students').doc(studentId).update({ status: newStatus });
    showToast(s.name + ' has been ' + (newStatus === 'blocked' ? 'blocked 🚫' : 'unblocked ✅'));
  } catch (e) {
    showToast('Error: ' + e.message);
  }
}

async function toggleBlockFromModal() {
  await toggleBlock(modalStudentId);
  closeModal();
}

// =============================================
// STUDENT MODAL
// =============================================

function openStudentModal(id) {
  const s = allStudents.find(x => x.id === id);
  if (!s) return;
  modalStudentId = id;
  const ini = s.name.split(' ').map(w => w[0]).join('').slice(0, 2);
  const yr  = ['st','nd','rd','th'][Math.min(s.year - 1, 3)];
  document.getElementById('modal-avatar').textContent = ini;
  document.getElementById('modal-name').textContent   = s.name;
  document.getElementById('modal-id').textContent     = s.id;
  document.getElementById('modal-details').innerHTML =
    '<div class="modal-detail"><span class="modal-detail-label">Email</span><span class="modal-detail-value">' + s.email + '</span></div>' +
    '<div class="modal-detail"><span class="modal-detail-label">Course</span><span class="modal-detail-value">' + s.course + ' — ' + s.year + yr + ' Year</span></div>' +
    '<div class="modal-detail"><span class="modal-detail-label">Books Out</span><span class="modal-detail-value">' + (s.borrowed || 0) + ' of 3</span></div>' +
    '<div class="modal-detail"><span class="modal-detail-label">Status</span><span class="modal-detail-value"><span class="status-badge ' + s.status + '"><span class="status-dot"></span>' + s.status.charAt(0).toUpperCase() + s.status.slice(1) + '</span></span></div>';
  const btn = document.getElementById('modal-toggle-btn');
  if (s.status === 'blocked') {
    btn.textContent = 'Unblock Student';
    btn.style.cssText = 'background:var(--success);color:#fff;border:none;padding:9px 18px;border-radius:8px;font-size:13px;font-weight:500;cursor:pointer;font-family:DM Sans,sans-serif';
  } else {
    btn.textContent = 'Block Student';
    btn.style.cssText = 'background:var(--danger);color:#fff;border:none;padding:9px 18px;border-radius:8px;font-size:13px;font-weight:500;cursor:pointer;font-family:DM Sans,sans-serif';
  }
  document.getElementById('student-modal').classList.add('active');
}

function closeModal() {
  document.getElementById('student-modal').classList.remove('active');
}

// =============================================
// TABLE FILTERS
// =============================================

function filterStudents(val) { searchFilter = val.toLowerCase(); applyFilters(); }
function filterByCourse(val) { courseFilter = val; applyFilters(); }
function filterByStatus(val) { statusFilter = val; applyFilters(); }

function applyFilters() {
  const data = allStudents.filter(s => {
    const ms = !searchFilter || s.name.toLowerCase().includes(searchFilter) || s.id.includes(searchFilter) || s.course.toLowerCase().includes(searchFilter);
    return ms && (!courseFilter || s.course === courseFilter) && (!statusFilter || s.status === statusFilter);
  });
  renderStudentsTable(data);
}

// =============================================
// BOOKS GRID
// =============================================

function renderBooksGrid(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;
  if (!allBooks.length) { container.innerHTML = '<p style="color:var(--text-muted);font-size:13px">Loading books...</p>'; return; }
  const colors = ['#1a3a5c','#2d1b4e','#1a4a2e','#4a1a1a','#2d3d1a','#1a3d4a'];
  container.innerHTML = allBooks.map((b, i) =>
    '<div class="book-card">' +
    '<div class="book-cover" style="background:' + colors[i % colors.length] + '">' + (b.icon || '📚') + '</div>' +
    '<div class="book-info"><div class="book-title">' + b.title + '</div><div class="book-author">' + b.author + '</div>' +
    '<div class="' + (b.available ? 'book-available' : 'book-unavailable') + '">' + (b.available ? '✓ Available' : '✗ Checked Out') + '</div></div></div>'
  ).join('');
}

// =============================================
// COURSE BARS
// =============================================

function renderCourseBars() {
  const el = document.getElementById('course-bars');
  if (!el || !allStudents.length) return;
  const counts = {};
  allStudents.forEach(s => { counts[s.course] = (counts[s.course] || 0) + 1; });
  const max = Math.max.apply(null, Object.values(counts));
  const clrs = { BSIT:'#c0392b',BSCS:'#3498db',BSBA:'#f39c12',BSED:'#9b59b6',BSN:'#27ae60',BSCE:'#e67e22' };
  el.innerHTML = Object.entries(counts).map(function(entry) {
    var course = entry[0], count = entry[1];
    return '<div style="margin-bottom:14px"><div style="display:flex;justify-content:space-between;margin-bottom:5px">' +
      '<span style="font-size:12px;font-weight:600;color:var(--text)">' + course + '</span>' +
      '<span style="font-size:12px;color:var(--text-muted)">' + count + ' students</span></div>' +
      '<div style="height:8px;background:rgba(255,255,255,0.08);border-radius:4px;overflow:hidden">' +
      '<div style="height:100%;width:' + ((count / max) * 100) + '%;background:' + (clrs[course] || 'var(--neu-red)') + ';border-radius:4px;transition:width 0.6s ease"></div></div></div>';
  }).join('');
}

// =============================================
// PROFILE VIEWS
// =============================================

function populateAdminProfile() {
  const name   = currentUser.displayName || currentUser.email.split('@')[0];
  const method = currentUser.providerData[0] && currentUser.providerData[0].providerId === 'google.com' ? 'Google Sign-In' : 'Email & Password';
  var setEl = function(id, val) { var el = document.getElementById(id); if (el) el.textContent = val; };
  setEl('admin-profile-name', name);
  setEl('admin-profile-fullname', name);
  setEl('admin-profile-email', currentUser.email);
  setEl('admin-profile-email2', currentUser.email);
  setEl('admin-login-method', method);
  setEl('admin-profile-initials', name.split(' ').map(function(w){return w[0];}).join('').slice(0,2).toUpperCase());
  var wrap = document.getElementById('admin-avatar-wrap');
  if (wrap) {
    if (currentUser.photoURL) wrap.innerHTML = '<img src="' + currentUser.photoURL + '" style="width:100%;height:100%;object-fit:cover;border-radius:50%">';
    else wrap.textContent = name.split(' ').map(function(w){return w[0];}).join('').slice(0,2).toUpperCase();
  }
}

function populateStudentProfile() {
  var name   = currentUser.displayName || currentUser.email.split('@')[0];
  var record = allStudents.find(function(s){ return s.email === currentUser.email; });
  var setEl  = function(id, val) { var el = document.getElementById(id); if (el) el.textContent = val; };
  var ini    = name.split(' ').map(function(w){return w[0];}).join('').slice(0,2).toUpperCase();
  setEl('student-welcome-name', (record ? record.name : name).split(' ')[0]);
  setEl('profile-name',     record ? record.name : name);
  setEl('profile-fullname', record ? record.name : name);
  setEl('profile-email',    currentUser.email);
  setEl('profile-email2',   currentUser.email);
  setEl('profile-sid',      record ? record.id : '—');
  setEl('profile-course',   record ? record.course + ' — ' + record.year + ['st','nd','rd','th'][Math.min(record.year-1,3)] + ' Year' : '—');
  setEl('profile-initials', ini);
  setEl('my-borrowed-count', record ? (record.borrowed || 0) : 0);
  var wrap = document.getElementById('student-avatar-wrap');
  if (wrap) {
    if (currentUser.photoURL) wrap.innerHTML = '<img src="' + currentUser.photoURL + '" style="width:100%;height:100%;object-fit:cover;border-radius:50%">';
    else wrap.textContent = ini;
  }
  if (record && record.status === 'blocked') {
    var overlay = document.getElementById('blocked-overlay');
    if (overlay) overlay.classList.add('active');
  }
}

// =============================================
// TOAST
// =============================================

var toastTimer;
function showToast(msg) {
  var t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ t.classList.remove('show'); }, 3200);
}

// =============================================
// EVENT LISTENERS
// =============================================

document.addEventListener('DOMContentLoaded', function() {
  var modal = document.getElementById('student-modal');
  if (modal) modal.addEventListener('click', function(e){ if (e.target === this) closeModal(); });
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape') { closeModal(); closeAddStudentModal(); } });
  var passEl = document.getElementById('login-pass');
  if (passEl) passEl.addEventListener('keydown', function(e){ if (e.key === 'Enter') doLogin(); });
});

// =============================================
// RECENT STUDENTS (Dashboard)
// =============================================

function renderRecentStudents() {
  var el = document.getElementById('recent-students-list');
  if (!el) return;
  var recent = allStudents.slice(-4).reverse();
  if (!recent.length) { el.innerHTML = '<div style="padding:20px;color:var(--text-muted);font-size:13px">No students yet.</div>'; return; }
  el.innerHTML = recent.map(function(s) {
    var ini = s.name.split(' ').map(function(w){return w[0];}).join('').slice(0,2);
    return '<div style="display:flex;align-items:center;gap:14px;padding:14px 20px;border-bottom:1px solid var(--border)">' +
      '<div class="student-avatar">' + ini + '</div>' +
      '<div style="flex:1"><div style="font-size:13px;font-weight:500;color:#fff">' + s.name + '</div>' +
      '<div style="font-size:11px;color:var(--text-muted)">' + s.course + ' · ' + s.id + '</div></div>' +
      '<span class="status-badge ' + s.status + '"><span class="status-dot"></span>' + s.status.charAt(0).toUpperCase() + s.status.slice(1) + '</span></div>';
  }).join('');
}

// =============================================
// ADD STUDENT MODAL
// =============================================

function openAddStudentModal() {
  document.getElementById('add-student-modal').classList.add('active');
}

function closeAddStudentModal() {
  document.getElementById('add-student-modal').classList.remove('active');
}

async function saveNewStudent() {
  var name   = document.getElementById('new-student-name').value.trim();
  var id     = document.getElementById('new-student-id').value.trim();
  var email  = document.getElementById('new-student-email').value.trim();
  var course = document.getElementById('new-student-course').value;
  var year   = parseInt(document.getElementById('new-student-year').value);
  if (!name || !id || !email) { showToast('Please fill in all fields'); return; }
  if (allStudents.find(function(s){ return s.id === id; })) { showToast('Student ID already exists'); return; }
  var btn = document.getElementById('save-student-btn');
  btn.disabled = true; btn.textContent = 'Saving...';
  try {
    await db.collection('students').doc(id).set({ id: id, name: name, email: email, course: course, year: year, borrowed: 0, status: 'active' });
    showToast('Student saved to Firestore!');
    closeAddStudentModal();
    document.getElementById('new-student-name').value = '';
    document.getElementById('new-student-id').value   = '';
    document.getElementById('new-student-email').value = '';
  } catch(e) {
    showToast('Error: ' + e.message);
  }
  btn.disabled = false; btn.textContent = 'Save to Firestore';
}

// Close add-student modal on backdrop click
document.addEventListener('DOMContentLoaded', function() {
  var addModal = document.getElementById('add-student-modal');
  if (addModal) addModal.addEventListener('click', function(e){ if (e.target === this) closeAddStudentModal(); });
});

// =============================================
// VISITOR LOG — State & Listener
// =============================================

var allVisits   = [];
var unsubVisits = null;

function subscribeToVisits() {
  if (unsubVisits) unsubVisits();
  unsubVisits = db.collection('visits')
    .orderBy('timestamp', 'desc')
    .onSnapshot(function(snap) {
      allVisits = snap.docs.map(function(d) { return Object.assign({ id: d.id }, d.data()); });
      applyVisitorFilters();
    }, function(err) {
      showToast('Visitor log error: ' + err.message);
    });
}

// =============================================
// VISITOR FILTERS
// =============================================

function applyVisitorFilters() {
  var period  = document.getElementById('vf-period')  ? document.getElementById('vf-period').value  : 'all';
  var college = document.getElementById('vf-college') ? document.getElementById('vf-college').value : '';
  var reason  = document.getElementById('vf-reason')  ? document.getElementById('vf-reason').value  : '';
  var type    = document.getElementById('vf-type')    ? document.getElementById('vf-type').value    : '';
  var fromEl  = document.getElementById('vf-from');
  var toEl    = document.getElementById('vf-to');

  if (fromEl) fromEl.style.display = period === 'custom' ? 'block' : 'none';
  if (toEl)   toEl.style.display   = period === 'custom' ? 'block' : 'none';

  var today   = new Date().toISOString().split('T')[0];
  var weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];

  var filtered = allVisits.filter(function(v) {
    if (period === 'today'  && v.date !== today)   return false;
    if (period === 'week'   && v.date < weekAgo)    return false;
    if (period === 'custom') {
      var from = fromEl ? fromEl.value : '';
      var to   = toEl   ? toEl.value   : '';
      if (from && v.date < from) return false;
      if (to   && v.date > to)   return false;
    }
    if (college && v.college !== college) return false;
    if (reason  && v.reason  !== reason)  return false;
    if (type    && v.type    !== type)    return false;
    return true;
  });

  renderVisitorStats(filtered);
  renderVisitorCharts(filtered);
  renderVisitorTable(filtered);

  var lbl = document.getElementById('visitor-count-label');
  if (lbl) lbl.textContent = filtered.length + ' record' + (filtered.length !== 1 ? 's' : '');
}

function clearVisitorFilters() {
  ['vf-period','vf-college','vf-reason','vf-type'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.value = id === 'vf-period' ? 'all' : '';
  });
  var f = document.getElementById('vf-from'), t = document.getElementById('vf-to');
  if (f) f.value = '';
  if (t) t.value = '';
  applyVisitorFilters();
}

// =============================================
// VISITOR STATS
// =============================================

function renderVisitorStats(visits) {
  var today   = new Date().toISOString().split('T')[0];
  var weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
  var setEl = function(id, val) { var el = document.getElementById(id); if (el) el.textContent = val; };
  setEl('vs-total',   visits.length);
  setEl('vs-today',   visits.filter(function(v){ return v.date === today; }).length);
  setEl('vs-week',    visits.filter(function(v){ return v.date >= weekAgo; }).length);
  setEl('vs-students',visits.filter(function(v){ return v.type === 'student'; }).length);
}

// =============================================
// VISITOR CHARTS (bar charts)
// =============================================

function renderVisitorCharts(visits) {
  renderBarChart('visitor-chart-reason',  countByKey(visits, 'reason'),  '#3498db');
  renderBarChart('visitor-chart-college', countByKey(visits, 'college'), '#9b59b6');
}

function countByKey(arr, key) {
  var counts = {};
  arr.forEach(function(v) { if (v[key]) counts[v[key]] = (counts[v[key]] || 0) + 1; });
  return Object.entries(counts).sort(function(a,b){ return b[1]-a[1]; });
}

function renderBarChart(containerId, data, color) {
  var el = document.getElementById(containerId);
  if (!el) return;
  if (!data.length) { el.innerHTML = '<div style="color:var(--text-muted);font-size:13px;text-align:center;padding:12px">No data yet</div>'; return; }
  var max = data[0][1];
  el.innerHTML = data.slice(0, 6).map(function(entry) {
    var label = entry[0], count = entry[1];
    return '<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">' +
      '<span style="font-size:12px;color:var(--text-muted);width:130px;flex-shrink:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="' + label + '">' + label + '</span>' +
      '<div style="flex:1;height:8px;background:rgba(255,255,255,.07);border-radius:4px;overflow:hidden">' +
      '<div style="height:100%;width:' + ((count/max)*100) + '%;background:' + color + ';border-radius:4px;transition:width .6s ease"></div></div>' +
      '<span style="font-size:12px;color:var(--text);min-width:24px;text-align:right">' + count + '</span></div>';
  }).join('');
}

// =============================================
// VISITOR TABLE
// =============================================

function renderVisitorTable(visits) {
  var tbody = document.getElementById('visitors-tbody');
  if (!tbody) return;
  if (!visits.length) {
    tbody.innerHTML = '<tr><td colspan="5"><div class="empty-state"><div class="empty-icon">📋</div><p>No visits found for the selected filters.</p></div></td></tr>';
    return;
  }
  tbody.innerHTML = visits.map(function(v) {
    var ts = v.timestamp ? (v.timestamp.toDate ? v.timestamp.toDate() : new Date(v.timestamp)) : null;
    var dateStr = ts ? ts.toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' }) : (v.date || '—');
    var typeBadge = v.type === 'student'
      ? 'background:rgba(243,156,18,.12);color:var(--warning);border:1px solid rgba(243,156,18,.2)'
      : 'background:rgba(46,204,113,.12);color:#2ecc71;border:1px solid rgba(46,204,113,.2)';
    return '<tr>' +
      '<td style="font-weight:500;color:#fff">' + (v.name || '—') + '</td>' +
      '<td><span style="display:inline-block;padding:3px 9px;border-radius:20px;font-size:11px;font-weight:600;background:rgba(155,89,182,.15);color:#bb8fce;border:1px solid rgba(155,89,182,.2)">' + (v.college || '—') + '</span></td>' +
      '<td><span style="display:inline-block;padding:3px 9px;border-radius:20px;font-size:11px;font-weight:600;' + typeBadge + '">' + (v.type ? v.type.charAt(0).toUpperCase() + v.type.slice(1) : '—') + '</span></td>' +
      '<td><span style="display:inline-block;padding:3px 9px;border-radius:20px;font-size:11px;font-weight:600;background:rgba(52,152,219,.15);color:#5dade2;border:1px solid rgba(52,152,219,.2)">' + (v.reason || '—') + '</span></td>' +
      '<td style="color:var(--text-muted);font-size:12px">' + dateStr + '</td>' +
      '</tr>';
  }).join('');
}

// =============================================
// VISITOR LOG ENTRY (from login page)
// =============================================


function logAnotherVisit() {
  var successPage = document.getElementById('visitor-success');
  if (successPage) successPage.style.display = 'none';
  document.getElementById('login-page').style.display = 'flex';
  // Clear fields
  ['visitor-name'].forEach(function(id) { var el = document.getElementById(id); if (el) el.value = ''; });
  ['visitor-college','visitor-type','visitor-reason'].forEach(function(id) { var el = document.getElementById(id); if (el) el.value = ''; });
  var btn = document.getElementById('email-login-btn');
  if (btn) { btn.disabled = false; btn.textContent = 'Log My Visit'; }
}

async function logVisitorAndShowSuccess() {
  var name    = document.getElementById('visitor-name')    ? document.getElementById('visitor-name').value.trim() : '';
  var college = document.getElementById('visitor-college') ? document.getElementById('visitor-college').value     : '';
  var type    = document.getElementById('visitor-type')    ? document.getElementById('visitor-type').value        : '';
  var reason  = document.getElementById('visitor-reason')  ? document.getElementById('visitor-reason').value      : '';

  // Validate each field separately for clear error messages
  if (!name)    { showLoginError('Please enter your full name.');         return; }
  if (!college) { showLoginError('Please select your college.');          return; }
  if (!type)    { showLoginError('Please select your visitor type.');     return; }
  if (!reason)  { showLoginError('Please select a reason for visiting.'); return; }

  var btn   = document.getElementById('email-login-btn');
  var errEl = document.getElementById('login-error');
  if (btn)   { btn.disabled = true; btn.textContent = 'Logging visit...'; }
  if (errEl) errEl.style.display = 'none';

  try {
    var now = new Date();
    await db.collection('visits').add({
      name:      name,
      college:   college,
      type:      type,
      reason:    reason,
      email:     '',
      uid:       'visitor-' + Date.now(),
      date:      now.toISOString().split('T')[0],
      time:      now.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' }),
      timestamp: firebase.firestore.FieldValue.serverTimestamp(),
    });

    // Show success page
    document.getElementById('login-page').style.display = 'none';
    var successPage = document.getElementById('visitor-success');
    if (successPage) {
      successPage.style.display = 'flex';
      var summary = document.getElementById('visit-summary');
      if (summary) {
        summary.innerHTML =
          row('Name',    name) +
          row('College', college) +
          row('Type',    type.charAt(0).toUpperCase() + type.slice(1)) +
          row('Reason',  reason) +
          row('Time',    now.toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' }));
      }
    }

  } catch(e) {
    if (e.code === 'permission-denied') {
      showLoginError('Permission denied. Update your Firestore rules — see instructions below.');
      showToast('Go to Firestore Rules and allow unauthenticated writes to visits collection');
    } else {
      showLoginError('Error: ' + e.message);
    }
    if (btn) { btn.disabled = false; btn.textContent = 'Log My Visit'; }
  }
}

function row(label, value) {
  return '<div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:8px">' +
    '<span style="color:var(--text-muted)">' + label + '</span>' +
    '<span style="color:#fff;font-weight:500">' + value + '</span></div>';
}
