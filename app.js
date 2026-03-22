/* NEU LIBRARY PORTAL — app.js */

/* ── FIREBASE CONFIG ── */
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

/* ── ADMIN EMAILS ── */
const ADMIN_EMAILS = ['jcesperanza@neu.edu.ph', 'admin@neu.edu.ph', 'jeiameycantere@gmail.com'];

/* ── SEED DATA ── */
const SEED_STUDENTS = [
  {id:'2024-00123',name:'Juan Dela Cruz',  course:'BSIT',year:3,borrowed:3,status:'active', email:'juan.delacruz@neu.edu.ph'},
  {id:'2024-00145',name:'Ana Marie Santos',course:'BSCS',year:2,borrowed:1,status:'active', email:'ana.santos@neu.edu.ph'},
  {id:'2023-00891',name:'Ramon Cruz',      course:'BSBA',year:4,borrowed:0,status:'active', email:'ramon.cruz@neu.edu.ph'},
  {id:'2024-00217',name:'Liza Reyes',      course:'BSED',year:1,borrowed:2,status:'blocked',email:'liza.reyes@neu.edu.ph'},
  {id:'2022-01023',name:'Jose Torres',     course:'BSIT',year:4,borrowed:3,status:'active', email:'jose.torres@neu.edu.ph'},
  {id:'2023-00558',name:'Maria Flores',    course:'BSN', year:3,borrowed:1,status:'active', email:'maria.flores@neu.edu.ph'},
  {id:'2024-00389',name:'Carlos Bautista', course:'BSCE',year:2,borrowed:2,status:'active', email:'carlos.bautista@neu.edu.ph'},
  {id:'2023-00712',name:'Patricia Garcia', course:'BSCS',year:3,borrowed:0,status:'blocked',email:'patricia.garcia@neu.edu.ph'},
  {id:'2022-00934',name:'Miguel Villanueva',course:'BSIT',year:4,borrowed:1,status:'active',email:'miguel.villanueva@neu.edu.ph'},
  {id:'2024-00056',name:'Sofia Aquino',    course:'BSBA',year:1,borrowed:0,status:'active', email:'sofia.aquino@neu.edu.ph'},
];
const SEED_BOOKS = [
  {title:'Introduction to Algorithms',author:'Cormen et al.',icon:'📘',available:true, category:'CS'},
  {title:'Database Systems',          author:'Ramakrishnan', icon:'💾',available:true, category:'CS'},
  {title:'Computer Networks',         author:'Tanenbaum',    icon:'🌐',available:false,category:'IT'},
  {title:'Calculus Vol. 2',           author:'Stewart',      icon:'📐',available:true, category:'Math'},
  {title:'Data Structures',           author:'Goodrich',     icon:'🌳',available:false,category:'CS'},
  {title:'Network Security',          author:'Stallings',    icon:'🔐',available:true, category:'IT'},
  {title:'Discrete Mathematics',      author:'Rosen',        icon:'🔢',available:true, category:'Math'},
  {title:'Operating Systems',         author:'Silberschatz', icon:'💻',available:true, category:'CS'},
  {title:'Software Engineering',      author:'Sommerville',  icon:'⚙️',available:false,category:'IT'},
  {title:'Principles of Management',  author:'Robbins',      icon:'📋',available:true, category:'Business'},
  {title:'Human Anatomy',             author:'Tortora',      icon:'🫁',available:true, category:'Nursing'},
  {title:'Structural Analysis',       author:'Hibbeler',     icon:'🏗️',available:false,category:'CE'},
];

/* ── STATE ── */
var currentUser      = null;
var currentRole      = 'student';
var loginIntentional = false;
var allStudents      = [];
var allBooks         = [];
var modalStudentId   = null;
var sidebarOpen      = true;
var unsubStudents    = null;
var unsubVisits      = null;
var allVisits        = [];
var searchFilter     = '';
var courseFilter     = '';
var statusFilter     = '';

/* ══════════════════════════════════════════
   AUTH STATE OBSERVER
══════════════════════════════════════════ */
auth.onAuthStateChanged(function(user) {
  /* Visitor tab — always block dashboard access */
  if (currentRole === 'visitor') {
    if (user) auth.signOut();
    showPage('login-page');
    return;
  }

  if (user) {
    /* Only enter if user intentionally clicked login */
    if (!loginIntentional) {
      auth.signOut();
      showPage('login-page');
      return;
    }
    loginIntentional = false;
    currentUser = user;

    var isAdmin  = ADMIN_EMAILS.includes(user.email);
    var wantsAdmin = currentRole === 'admin';

    if (isAdmin) {
      currentRole = 'admin';
      seedAndStart();
    } else if (wantsAdmin) {
      /* Tried admin tab but email not authorized */
      auth.signOut();
      showLoginError('This email is not authorized as an administrator.');
    } else {
      currentRole = 'student';
      seedAndStart();
    }
  } else {
    showPage('login-page');
  }
});

async function seedAndStart() {
  await seedFirestoreIfEmpty();
  startApp();
}

/* ══════════════════════════════════════════
   PAGE VISIBILITY HELPERS
══════════════════════════════════════════ */
function showPage(pageId) {
  document.getElementById('login-page').style.display    = pageId === 'login-page'    ? 'flex'  : 'none';
  document.getElementById('visitor-success').style.display = pageId === 'visitor-success' ? 'flex' : 'none';
  document.getElementById('app').style.display           = pageId === 'app'           ? 'block' : 'none';
}

/* ══════════════════════════════════════════
   SEED FIRESTORE
══════════════════════════════════════════ */
async function seedFirestoreIfEmpty() {
  try {
    var snap = await db.collection('students').limit(1).get();
    if (!snap.empty) return;
    var batch = db.batch();
    SEED_STUDENTS.forEach(function(s) { batch.set(db.collection('students').doc(s.id), s); });
    SEED_BOOKS.forEach(function(b, i) { batch.set(db.collection('books').doc('book-'+(i+1)), b); });
    await batch.commit();
  } catch(e) { console.warn('Seed:', e.message); }
}

/* ══════════════════════════════════════════
   ROLE SWITCHER
══════════════════════════════════════════ */
function setRole(role) {
  currentRole = role;

  document.querySelectorAll('.role-tab').forEach(function(t, i) {
    t.classList.toggle('active',
      (i===0 && role==='student') ||
      (i===1 && role==='admin')   ||
      (i===2 && role==='visitor')
    );
  });

  var ef  = document.getElementById('email-fields');
  var vf  = document.getElementById('visitor-fields');
  var gd  = document.getElementById('google-divider');
  var gb  = document.getElementById('google-login-btn');
  var lb  = document.getElementById('email-login-btn');
  var err = document.getElementById('login-error');

  if (err) err.style.display = 'none';

  if (role === 'visitor') {
    if (ef) ef.style.display = 'none';
    if (vf) vf.style.display = 'block';
    if (gd) gd.style.display = 'none';
    if (gb) gb.style.display = 'none';
    if (lb) lb.textContent   = 'Log My Visit';
    /* Sign out any cached session */
    loginIntentional = false;
    auth.signOut();
  } else {
    if (ef) ef.style.display = 'block';
    if (vf) vf.style.display = 'none';
    if (gd) gd.style.display = 'flex';
    if (gb) gb.style.display = 'flex';
    if (lb) lb.textContent   = 'Sign In';
  }
}

/* ══════════════════════════════════════════
   LOGIN
══════════════════════════════════════════ */
function doLogin() {
  if (currentRole === 'visitor') { submitVisitorLog(); return; }
  var email = (document.getElementById('login-email') || {}).value;
  var pass  = (document.getElementById('login-pass')  || {}).value;
  if (!email || !pass) { showLoginError('Please enter your email and password.'); return; }
  var btn = document.getElementById('email-login-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Signing in…'; }
  hideLoginError();
  loginIntentional = true;
  auth.signInWithEmailAndPassword(email.trim(), pass).catch(function(e) {
    loginIntentional = false;
    showLoginError(friendlyError(e.code));
    if (btn) { btn.disabled = false; btn.textContent = 'Sign In'; }
  });
}

function googleLogin() {
  var btn = document.getElementById('google-login-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = 'Connecting…'; }
  hideLoginError();
  loginIntentional = true;
  // Force account picker every time so user can choose which account
  var provider = new firebase.auth.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  auth.signInWithPopup(provider).catch(function(e) {
    loginIntentional = false;
    var msg = e.code === 'auth/popup-blocked'         ? 'Popup blocked — please allow popups for this site.'
            : e.code === 'auth/popup-closed-by-user'  ? 'Sign-in was cancelled.'
            : e.code === 'auth/unauthorized-domain'   ? 'Domain not authorized — add it in Firebase Console → Authentication → Authorized Domains.'
            : e.code === 'auth/operation-not-allowed' ? 'Google Sign-In not enabled in Firebase.'
            : 'Sign-in failed: ' + (e.code || e.message);
    showLoginError(msg);
    if (btn) { btn.disabled = false; btn.innerHTML = '<span class="google-icon"></span> Connect with Google'; }
  });
}

async function doLogout() {
  if (unsubStudents) { unsubStudents(); unsubStudents = null; }
  if (unsubVisits)   { unsubVisits();   unsubVisits   = null; }
  await auth.signOut();
  currentUser = null;
  showPage('login-page');
  var overlay = document.getElementById('blocked-overlay');
  if (overlay) overlay.classList.remove('active');
  /* Reset form */
  var el; 
  if ((el = document.getElementById('login-email'))) el.value = '';
  if ((el = document.getElementById('login-pass')))  el.value = '';
  if ((el = document.getElementById('email-login-btn'))) { el.disabled = false; el.textContent = 'Sign In'; }
  if ((el = document.getElementById('google-login-btn'))) { el.disabled = false; el.innerHTML = '<span class="google-icon"></span> Connect with Google'; }
  hideLoginError();
  setRole('student');
}

function showLoginError(msg) {
  var el = document.getElementById('login-error');
  if (el) { el.textContent = msg; el.style.display = 'block'; }
}
function hideLoginError() {
  var el = document.getElementById('login-error');
  if (el) el.style.display = 'none';
}
function friendlyError(code) {
  var m = {'auth/user-not-found':'No account found with that email.','auth/wrong-password':'Incorrect password.','auth/invalid-email':'Invalid email address.','auth/too-many-requests':'Too many attempts. Try again later.','auth/popup-closed-by-user':'Sign-in was cancelled.'};
  return m[code] || 'Sign-in failed. Please try again.';
}

/* ══════════════════════════════════════════
   VISITOR LOG
══════════════════════════════════════════ */
async function submitVisitorLog() {
  var name    = val('visitor-name');
  var college = val('visitor-college');
  var type    = val('visitor-type');
  var reason  = val('visitor-reason');
  if (!name)    { showLoginError('Please enter your full name.');         return; }
  if (!college) { showLoginError('Please select your college.');          return; }
  if (!type)    { showLoginError('Please select your visitor type.');     return; }
  if (!reason)  { showLoginError('Please select a reason for visiting.'); return; }
  var btn = document.getElementById('email-login-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Logging visit…'; }
  hideLoginError();
  try {
    var now = new Date();
    await db.collection('visits').add({
      name: name, college: college, type: type, reason: reason,
      email: '', uid: 'visitor-'+Date.now(),
      date: now.toISOString().split('T')[0],
      time: now.toLocaleTimeString('en-PH',{hour:'2-digit',minute:'2-digit'}),
      timestamp: firebase.firestore.FieldValue.serverTimestamp(),
    });
    /* Show success */
    var summary = document.getElementById('visit-summary');
    if (summary) {
      summary.innerHTML =
        vrow('Name',    name) + vrow('College', college) +
        vrow('Type',    type.charAt(0).toUpperCase()+type.slice(1)) +
        vrow('Reason',  reason) +
        vrow('Time',    now.toLocaleString('en-PH',{dateStyle:'medium',timeStyle:'short'}));
    }
    showPage('visitor-success');
  } catch(e) {
    var msg = e.code === 'permission-denied'
      ? 'Permission denied. Update your Firestore rules to allow writes to the visits collection.'
      : 'Error: ' + e.message;
    showLoginError(msg);
    if (btn) { btn.disabled = false; btn.textContent = 'Log My Visit'; }
  }
}

function vrow(label, value) {
  return '<div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:8px">'+
    '<span style="color:var(--text-muted)">'+label+'</span>'+
    '<span style="color:#fff;font-weight:500">'+value+'</span></div>';
}

function logAnotherVisit() {
  ['visitor-name','visitor-college','visitor-type','visitor-reason'].forEach(function(id) {
    var el = document.getElementById(id); if (el) el.value = '';
  });
  var btn = document.getElementById('email-login-btn');
  if (btn) { btn.disabled = false; btn.textContent = 'Log My Visit'; }
  hideLoginError();
  showPage('login-page');
}

function goBackToLogin() {
  showPage('login-page');
}

/* ══════════════════════════════════════════
   APP INIT
══════════════════════════════════════════ */
function startApp() {
  showPage('app');
  var name     = currentUser.displayName || currentUser.email.split('@')[0];
  var initials = name.split(' ').map(function(w){return w[0];}).join('').slice(0,2).toUpperCase();
  var av = document.getElementById('nav-avatar');
  if (av) {
    if (currentUser.photoURL) av.innerHTML = '<img src="'+currentUser.photoURL+'" alt="">';
    else av.textContent = initials;
  }
  set('nav-name', name);
  set('nav-role', currentRole === 'admin' ? 'Administrator' : 'Student');
  buildNav();
  subscribeToStudents();
  loadBooks();
  if (currentRole === 'admin') { subscribeToVisits(); populateAdminProfile(); }
  navigateTo(currentRole === 'admin' ? 'dashboard' : 'my-dashboard');
}

/* ══════════════════════════════════════════
   FIRESTORE — STUDENTS (real-time)
══════════════════════════════════════════ */
function subscribeToStudents() {
  if (unsubStudents) unsubStudents();
  unsubStudents = db.collection('students').onSnapshot(function(snap) {
    allStudents = snap.docs.map(function(d){ return Object.assign({firestoreId:d.id}, d.data()); });
    applyFilters();
    updateDashboardStats();
    renderCourseBars();
    renderRecentStudents();
    if (currentRole === 'student') populateStudentProfile();
  }, function(e){ showToast('Firestore error: '+e.message); });
}

/* ══════════════════════════════════════════
   FIRESTORE — BOOKS (one-time)
══════════════════════════════════════════ */
async function loadBooks() {
  try {
    var snap = await db.collection('books').get();
    allBooks = snap.docs.map(function(d){ return Object.assign({firestoreId:d.id}, d.data()); });
    renderBooksGrid('admin-books-grid');
    renderBooksGrid('student-books-grid');
    updateDashboardStats();
  } catch(e) { console.error('Books:', e); }
}

/* ══════════════════════════════════════════
   FIRESTORE — VISITS (real-time)
══════════════════════════════════════════ */
function subscribeToVisits() {
  if (unsubVisits) unsubVisits();
  unsubVisits = db.collection('visits').orderBy('timestamp','desc').onSnapshot(function(snap) {
    allVisits = snap.docs.map(function(d){ return Object.assign({id:d.id}, d.data()); });
    applyVisitorFilters();
  }, function(e){ showToast('Visits error: '+e.message); });
}

/* ══════════════════════════════════════════
   DASHBOARD STATS
══════════════════════════════════════════ */
function updateDashboardStats() {
  set('stat-students', allStudents.length);
  set('stat-books',    allBooks.length || '—');
  set('stat-borrowed', allStudents.reduce(function(a,s){return a+(s.borrowed||0);}, 0));
  set('stat-blocked',  allStudents.filter(function(s){return s.status==='blocked';}).length);
}

function renderRecentStudents() {
  var el = document.getElementById('recent-students-list');
  if (!el) return;
  var recent = allStudents.slice(-4).reverse();
  if (!recent.length) { el.innerHTML='<div style="padding:20px;color:var(--text-muted);font-size:13px">No students yet.</div>'; return; }
  el.innerHTML = recent.map(function(s) {
    var ini = s.name.split(' ').map(function(w){return w[0];}).join('').slice(0,2);
    return '<div style="display:flex;align-items:center;gap:14px;padding:14px 20px;border-bottom:1px solid var(--border)">'+
      '<div class="student-avatar">'+ini+'</div>'+
      '<div style="flex:1"><div style="font-size:13px;font-weight:500;color:#fff">'+s.name+'</div>'+
      '<div style="font-size:11px;color:var(--text-muted)">'+s.course+' · '+s.id+'</div></div>'+
      '<span class="status-badge '+s.status+'"><span class="status-dot"></span>'+s.status.charAt(0).toUpperCase()+s.status.slice(1)+'</span></div>';
  }).join('');
}

/* ══════════════════════════════════════════
   NAVIGATION
══════════════════════════════════════════ */
function buildNav() {
  var nav = document.getElementById('sidebar-nav');
  if (!nav) return;
  var adminNav =
    '<div class="nav-section-label">Main</div>'+
    '<div class="nav-item" onclick="navigateTo(\'dashboard\')"     data-view="dashboard"><span class="nav-icon">🏠</span> Dashboard</div>'+
    '<div class="nav-item" onclick="navigateTo(\'students\')"      data-view="students"><span class="nav-icon">👥</span> Students <span class="nav-badge" id="students-nav-badge">'+allStudents.length+'</span></div>'+
    '<div class="nav-item" onclick="navigateTo(\'books\')"         data-view="books"><span class="nav-icon">📚</span> Book Inventory</div>'+
    '<div class="nav-item" onclick="navigateTo(\'visitors\')"      data-view="visitors"><span class="nav-icon">📋</span> Visitor Log</div>'+
    '<div class="nav-section-label">Reports</div>'+
    '<div class="nav-item" onclick="navigateTo(\'reports\')"       data-view="reports"><span class="nav-icon">📊</span> Reports</div>'+
    '<div class="nav-section-label">Account</div>'+
    '<div class="nav-item" onclick="navigateTo(\'admin-profile\')" data-view="admin-profile"><span class="nav-icon">👤</span> My Profile</div>';
  var studentNav =
    '<div class="nav-section-label">My Library</div>'+
    '<div class="nav-item" onclick="navigateTo(\'my-dashboard\')"  data-view="my-dashboard"><span class="nav-icon">🏠</span> Dashboard</div>'+
    '<div class="nav-item" onclick="navigateTo(\'browse\')"        data-view="browse"><span class="nav-icon">🔍</span> Browse Books</div>'+
    '<div class="nav-section-label">Account</div>'+
    '<div class="nav-item" onclick="navigateTo(\'profile\')"       data-view="profile"><span class="nav-icon">👤</span> My Profile</div>';
  nav.innerHTML = currentRole === 'admin' ? adminNav : studentNav;
}

function navigateTo(viewId) {
  document.querySelectorAll('.view').forEach(function(v){v.classList.remove('active');});
  var t = document.getElementById('view-'+viewId);
  if (t) t.classList.add('active');
  document.querySelectorAll('.nav-item').forEach(function(i){i.classList.toggle('active',i.getAttribute('data-view')===viewId);});
  var titles = {dashboard:'Dashboard',students:'Students',books:'Book Inventory',visitors:'Visitor Log',reports:'Reports','admin-profile':'My Profile','my-dashboard':'My Library',browse:'Browse Books',profile:'My Profile'};
  set('topbar-title', titles[viewId]||'NEU Library');
  if (window.innerWidth < 900) closeSidebar();
}

/* ══════════════════════════════════════════
   SIDEBAR
══════════════════════════════════════════ */
function toggleSidebar() {
  sidebarOpen = !sidebarOpen;
  document.getElementById('sidebar').classList.toggle('collapsed',!sidebarOpen);
  document.getElementById('topbar').classList.toggle('full-width',!sidebarOpen);
  document.getElementById('main-content').classList.toggle('full-width',!sidebarOpen);
  document.getElementById('sidebar-overlay').classList.toggle('active',sidebarOpen&&window.innerWidth<900);
}
function closeSidebar() {
  sidebarOpen = false;
  document.getElementById('sidebar').classList.add('collapsed');
  document.getElementById('topbar').classList.add('full-width');
  document.getElementById('main-content').classList.add('full-width');
  document.getElementById('sidebar-overlay').classList.remove('active');
}

/* ══════════════════════════════════════════
   STUDENTS TABLE
══════════════════════════════════════════ */
function renderStudentsTable(data) {
  var tbody = document.getElementById('students-tbody');
  if (!tbody) return;
  if (!data.length) { tbody.innerHTML='<tr><td colspan="6"><div class="empty-state"><div class="empty-icon">🔍</div><p>No students found.</p></div></td></tr>'; return; }
  tbody.innerHTML = data.map(function(s) {
    var ini = s.name.split(' ').map(function(w){return w[0];}).join('').slice(0,2);
    var yr  = ['st','nd','rd','th'][Math.min(s.year-1,3)];
    var bb  = s.status==='active'
      ? '<button class="action-btn block-btn"   onclick="toggleBlock(\''+s.id+'\')">Block</button>'
      : '<button class="action-btn unblock-btn" onclick="toggleBlock(\''+s.id+'\')">Unblock</button>';
    return '<tr>'+
      '<td><div class="student-cell"><div class="student-avatar">'+ini+'</div><div>'+
      '<div class="student-name">'+s.name+'</div><div class="student-id">'+s.id+'</div></div></div></td>'+
      '<td><span class="course-badge">'+s.course+'</span></td>'+
      '<td>'+s.year+yr+' Year</td><td>'+(s.borrowed||0)+'/3</td>'+
      '<td><span class="status-badge '+s.status+'"><span class="status-dot"></span>'+s.status.charAt(0).toUpperCase()+s.status.slice(1)+'</span></td>'+
      '<td><div class="action-btns"><button class="action-btn view-btn" onclick="openStudentModal(\''+s.id+'\')">View</button>'+bb+'</div></td></tr>';
  }).join('');
}

/* ══════════════════════════════════════════
   BLOCK / UNBLOCK
══════════════════════════════════════════ */
async function toggleBlock(id) {
  var s = allStudents.find(function(x){return x.id===id;});
  if (!s) return;
  var ns = s.status==='active' ? 'blocked' : 'active';
  try {
    await db.collection('students').doc(id).update({status:ns});
    showToast(s.name+' has been '+(ns==='blocked'?'blocked 🚫':'unblocked ✅'));
  } catch(e) { showToast('Error: '+e.message); }
}
async function toggleBlockFromModal() { await toggleBlock(modalStudentId); closeModal(); }

/* ══════════════════════════════════════════
   STUDENT MODAL
══════════════════════════════════════════ */
function openStudentModal(id) {
  var s = allStudents.find(function(x){return x.id===id;});
  if (!s) return;
  modalStudentId = id;
  var ini = s.name.split(' ').map(function(w){return w[0];}).join('').slice(0,2);
  var yr  = ['st','nd','rd','th'][Math.min(s.year-1,3)];
  set('modal-avatar', ini);
  set('modal-name',   s.name);
  set('modal-id',     s.id);
  document.getElementById('modal-details').innerHTML =
    mrow('Email',    s.email)+mrow('Course',s.course+' — '+s.year+yr+' Year')+
    mrow('Books Out',(s.borrowed||0)+' of 3')+
    '<div class="modal-detail"><span class="modal-detail-label">Status</span><span class="modal-detail-value"><span class="status-badge '+s.status+'"><span class="status-dot"></span>'+s.status.charAt(0).toUpperCase()+s.status.slice(1)+'</span></span></div>';
  var btn = document.getElementById('modal-toggle-btn');
  if (s.status==='blocked') { btn.textContent='Unblock Student'; btn.style.cssText='background:var(--success);color:#fff;border:none;padding:9px 18px;border-radius:8px;font-size:13px;font-weight:500;cursor:pointer'; }
  else                      { btn.textContent='Block Student';   btn.style.cssText='background:var(--danger);color:#fff;border:none;padding:9px 18px;border-radius:8px;font-size:13px;font-weight:500;cursor:pointer'; }
  document.getElementById('student-modal').classList.add('active');
}
function mrow(l,v){return '<div class="modal-detail"><span class="modal-detail-label">'+l+'</span><span class="modal-detail-value">'+v+'</span></div>';}
function closeModal(){document.getElementById('student-modal').classList.remove('active');}

/* ══════════════════════════════════════════
   ADD STUDENT MODAL
══════════════════════════════════════════ */
function openAddStudentModal(){document.getElementById('add-student-modal').classList.add('active');}
function closeAddStudentModal(){document.getElementById('add-student-modal').classList.remove('active');}
async function saveNewStudent() {
  var name=val('new-student-name'), id=val('new-student-id'), email=val('new-student-email');
  var course=val('new-student-course'), year=parseInt(val('new-student-year'));
  if (!name||!id||!email){showToast('Please fill in all fields');return;}
  if (allStudents.find(function(s){return s.id===id;})){showToast('Student ID already exists');return;}
  var btn=document.getElementById('save-student-btn');
  btn.disabled=true; btn.textContent='Saving…';
  try {
    await db.collection('students').doc(id).set({id,name,email,course,year,borrowed:0,status:'active'});
    showToast('Student saved! ✅');
    closeAddStudentModal();
    ['new-student-name','new-student-id','new-student-email'].forEach(function(i){var e=document.getElementById(i);if(e)e.value='';});
  } catch(e){showToast('Error: '+e.message);}
  btn.disabled=false; btn.textContent='Save to Firestore';
}

/* ══════════════════════════════════════════
   TABLE FILTERS
══════════════════════════════════════════ */
function filterStudents(v){searchFilter=v.toLowerCase();applyFilters();}
function filterByCourse(v){courseFilter=v;applyFilters();}
function filterByStatus(v){statusFilter=v;applyFilters();}
function applyFilters(){
  renderStudentsTable(allStudents.filter(function(s){
    var ms=!searchFilter||s.name.toLowerCase().includes(searchFilter)||s.id.includes(searchFilter)||s.course.toLowerCase().includes(searchFilter);
    return ms&&(!courseFilter||s.course===courseFilter)&&(!statusFilter||s.status===statusFilter);
  }));
}

/* ══════════════════════════════════════════
   BOOKS GRID
══════════════════════════════════════════ */
function renderBooksGrid(cid) {
  var c = document.getElementById(cid); if (!c) return;
  if (!allBooks.length){c.innerHTML='<p style="color:var(--text-muted);font-size:13px">Loading…</p>';return;}
  var colors=['#1a3a5c','#2d1b4e','#1a4a2e','#4a1a1a','#2d3d1a','#1a3d4a'];
  c.innerHTML=allBooks.map(function(b,i){
    return '<div class="book-card"><div class="book-cover" style="background:'+colors[i%colors.length]+'">'+b.icon+'</div>'+
      '<div class="book-info"><div class="book-title">'+b.title+'</div><div class="book-author">'+b.author+'</div>'+
      '<div class="'+(b.available?'book-available':'book-unavailable')+'">'+(b.available?'✓ Available':'✗ Checked Out')+'</div></div></div>';
  }).join('');
}

/* ══════════════════════════════════════════
   COURSE BARS
══════════════════════════════════════════ */
function renderCourseBars() {
  var el=document.getElementById('course-bars'); if(!el||!allStudents.length) return;
  var counts={};
  allStudents.forEach(function(s){counts[s.course]=(counts[s.course]||0)+1;});
  var max=Math.max.apply(null,Object.values(counts));
  var clrs={BSIT:'#c0392b',BSCS:'#3498db',BSBA:'#f39c12',BSED:'#9b59b6',BSN:'#27ae60',BSCE:'#e67e22'};
  el.innerHTML=Object.entries(counts).map(function(e){
    var c=e[0],n=e[1];
    return '<div style="margin-bottom:14px"><div style="display:flex;justify-content:space-between;margin-bottom:5px">'+
      '<span style="font-size:12px;font-weight:600;color:var(--text)">'+c+'</span>'+
      '<span style="font-size:12px;color:var(--text-muted)">'+n+' students</span></div>'+
      '<div style="height:8px;background:rgba(255,255,255,.08);border-radius:4px;overflow:hidden">'+
      '<div style="height:100%;width:'+((n/max)*100)+'%;background:'+(clrs[c]||'var(--neu-red)')+';border-radius:4px;transition:width .6s ease"></div></div></div>';
  }).join('');
}

/* ══════════════════════════════════════════
   VISITOR LOG — FILTERS
══════════════════════════════════════════ */
function applyVisitorFilters() {
  var period  = val('vf-period')  || 'all';
  var college = val('vf-college') || '';
  var reason  = val('vf-reason')  || '';
  var type    = val('vf-type')    || '';
  var fe = document.getElementById('vf-from'), te = document.getElementById('vf-to');
  if (fe) fe.style.display = period==='custom' ? 'block' : 'none';
  if (te) te.style.display = period==='custom' ? 'block' : 'none';
  var today   = new Date().toISOString().split('T')[0];
  var weekAgo = new Date(Date.now()-7*86400000).toISOString().split('T')[0];
  var filtered = allVisits.filter(function(v) {
    if (period==='today'  && v.date!==today)  return false;
    if (period==='week'   && v.date<weekAgo)   return false;
    if (period==='custom') {
      var from=val('vf-from'), to=val('vf-to');
      if (from&&v.date<from) return false;
      if (to  &&v.date>to)   return false;
    }
    if (college && v.college!==college) return false;
    if (reason  && v.reason !==reason)  return false;
    if (type    && v.type   !==type)    return false;
    return true;
  });
  renderVisitorStats(filtered);
  renderVisitorCharts(filtered);
  renderVisitorTable(filtered);
  var lbl=document.getElementById('visitor-count-label');
  if(lbl) lbl.textContent=filtered.length+' record'+(filtered.length!==1?'s':'');
}
function clearVisitorFilters(){
  ['vf-period','vf-college','vf-reason','vf-type'].forEach(function(id){var e=document.getElementById(id);if(e)e.value=id==='vf-period'?'all':'';});
  var f=document.getElementById('vf-from'),t=document.getElementById('vf-to');
  if(f)f.value='';if(t)t.value='';
  applyVisitorFilters();
}

/* ── Visitor Stats ── */
function renderVisitorStats(visits) {
  var today=new Date().toISOString().split('T')[0];
  var wago=new Date(Date.now()-7*86400000).toISOString().split('T')[0];
  set('vs-total',   visits.length);
  set('vs-today',   visits.filter(function(v){return v.date===today;}).length);
  set('vs-week',    visits.filter(function(v){return v.date>=wago;}).length);
  set('vs-students',visits.filter(function(v){return v.type==='student';}).length);
}

/* ── Visitor Charts ── */
function renderVisitorCharts(visits) {
  renderBarChart('visitor-chart-reason',  countByKey(visits,'reason'),  '#3498db');
  renderBarChart('visitor-chart-college', countByKey(visits,'college'), '#9b59b6');
}
function countByKey(arr,key){
  var c={};arr.forEach(function(v){if(v[key])c[v[key]]=(c[v[key]]||0)+1;});
  return Object.entries(c).sort(function(a,b){return b[1]-a[1];});
}
function renderBarChart(cid,data,color){
  var el=document.getElementById(cid);if(!el)return;
  if(!data.length){el.innerHTML='<div style="color:var(--text-muted);font-size:13px;text-align:center;padding:12px">No data yet</div>';return;}
  var max=data[0][1];
  el.innerHTML=data.slice(0,6).map(function(e){
    var l=e[0],n=e[1];
    return '<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">'+
      '<span style="font-size:12px;color:var(--text-muted);width:130px;flex-shrink:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="'+l+'">'+l+'</span>'+
      '<div style="flex:1;height:8px;background:rgba(255,255,255,.07);border-radius:4px;overflow:hidden">'+
      '<div style="height:100%;width:'+((n/max)*100)+'%;background:'+color+';border-radius:4px;transition:width .6s ease"></div></div>'+
      '<span style="font-size:12px;color:var(--text);min-width:24px;text-align:right">'+n+'</span></div>';
  }).join('');
}

/* ── Visitor Table ── */
function renderVisitorTable(visits){
  var tbody=document.getElementById('visitors-tbody');if(!tbody)return;
  if(!visits.length){tbody.innerHTML='<tr><td colspan="5"><div class="empty-state"><div class="empty-icon">📋</div><p>No visits found.</p></div></td></tr>';return;}
  tbody.innerHTML=visits.map(function(v){
    var ts=v.timestamp?(v.timestamp.toDate?v.timestamp.toDate():new Date(v.timestamp)):null;
    var ds=ts?ts.toLocaleString('en-PH',{dateStyle:'medium',timeStyle:'short'}):(v.date||'—');
    var tb=v.type==='student'
      ?'background:rgba(243,156,18,.12);color:var(--warning);border:1px solid rgba(243,156,18,.2)'
      :'background:rgba(46,204,113,.12);color:#2ecc71;border:1px solid rgba(46,204,113,.2)';
    return '<tr>'+
      '<td style="font-weight:500;color:#fff">'+(v.name||'—')+'</td>'+
      '<td><span style="display:inline-block;padding:3px 9px;border-radius:20px;font-size:11px;font-weight:600;background:rgba(155,89,182,.15);color:#bb8fce;border:1px solid rgba(155,89,182,.2)">'+(v.college||'—')+'</span></td>'+
      '<td><span style="display:inline-block;padding:3px 9px;border-radius:20px;font-size:11px;font-weight:600;'+tb+'">'+(v.type?v.type.charAt(0).toUpperCase()+v.type.slice(1):'—')+'</span></td>'+
      '<td><span style="display:inline-block;padding:3px 9px;border-radius:20px;font-size:11px;font-weight:600;background:rgba(52,152,219,.15);color:#5dade2;border:1px solid rgba(52,152,219,.2)">'+(v.reason||'—')+'</span></td>'+
      '<td style="color:var(--text-muted);font-size:12px">'+ds+'</td></tr>';
  }).join('');
}

/* ══════════════════════════════════════════
   PROFILE VIEWS
══════════════════════════════════════════ */
function populateAdminProfile(){
  var name=currentUser.displayName||currentUser.email.split('@')[0];
  var method=currentUser.providerData[0]&&currentUser.providerData[0].providerId==='google.com'?'Google Sign-In':'Email & Password';
  set('admin-profile-name',name);set('admin-profile-fullname',name);
  set('admin-profile-email',currentUser.email);set('admin-profile-email2',currentUser.email);
  set('admin-login-method',method);
  set('admin-profile-initials',name.split(' ').map(function(w){return w[0];}).join('').slice(0,2).toUpperCase());
  var wrap=document.getElementById('admin-avatar-wrap');
  if(wrap){if(currentUser.photoURL)wrap.innerHTML='<img src="'+currentUser.photoURL+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%">';
  else wrap.textContent=name.split(' ').map(function(w){return w[0];}).join('').slice(0,2).toUpperCase();}
}
function populateStudentProfile(){
  var name=currentUser.displayName||currentUser.email.split('@')[0];
  var record=allStudents.find(function(s){return s.email===currentUser.email;});
  var ini=name.split(' ').map(function(w){return w[0];}).join('').slice(0,2).toUpperCase();
  set('student-welcome-name',(record?record.name:name).split(' ')[0]);
  set('profile-name',     record?record.name:name);
  set('profile-fullname', record?record.name:name);
  set('profile-email',    currentUser.email);
  set('profile-email2',   currentUser.email);
  set('profile-sid',      record?record.id:'—');
  set('profile-course',   record?record.course+' — '+record.year+['st','nd','rd','th'][Math.min(record.year-1,3)]+' Year':'—');
  set('profile-initials', ini);
  set('my-borrowed-count',record?(record.borrowed||0):0);
  var wrap=document.getElementById('student-avatar-wrap');
  if(wrap){if(currentUser.photoURL)wrap.innerHTML='<img src="'+currentUser.photoURL+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%">';
  else wrap.textContent=ini;}
  if(record&&record.status==='blocked'){var o=document.getElementById('blocked-overlay');if(o)o.classList.add('active');}
}

/* ══════════════════════════════════════════
   TOAST
══════════════════════════════════════════ */
var toastTimer;
function showToast(msg){
  var t=document.getElementById('toast');
  t.textContent=msg;t.classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(function(){t.classList.remove('show');},3200);
}

/* ══════════════════════════════════════════
   HELPERS
══════════════════════════════════════════ */
function set(id,v){var e=document.getElementById(id);if(e)e.textContent=v;}
function val(id){var e=document.getElementById(id);return e?e.value:'';}

/* ══════════════════════════════════════════
   EVENT LISTENERS
══════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded',function(){
  var sm=document.getElementById('student-modal');
  if(sm) sm.addEventListener('click',function(e){if(e.target===this)closeModal();});
  var am=document.getElementById('add-student-modal');
  if(am) am.addEventListener('click',function(e){if(e.target===this)closeAddStudentModal();});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'){closeModal();closeAddStudentModal();}});
  var lp=document.getElementById('login-pass');
  if(lp) lp.addEventListener('keydown',function(e){if(e.key==='Enter')doLogin();});
});
