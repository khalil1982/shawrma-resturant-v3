/**
 * Dashboard Page JavaScript
 * معالجة الصفحة الرئيسية وتسجيل الخروج
 */

// الحصول على معلومات الجلسة
const sessionId = sessionStorage.getItem('sessionId');
const username = sessionStorage.getItem('username');
const role = sessionStorage.getItem('role');

// العناصر
const userNameElement = document.getElementById('userName');
const userRoleElement = document.getElementById('userRole');
const userRoleIcon = document.getElementById('userRoleIcon');
const logoutBtn = document.getElementById('logoutBtn');

/**
 * تهيئة الصفحة
 */
function initializeDashboard() {
  // التحقق من وجود جلسة نشطة
  if (!sessionId || !username || !role) {
    console.error('No active session found');
    alert('لا توجد جلسة نشطة. يرجى تسجيل الدخول');
    // العودة لصفحة تسجيل الدخول
    window.location.reload();
    return;
  }

  // عرض معلومات المستخدم
  displayUserInfo();

  // إضافة مستمع لزر الخروج
  logoutBtn.addEventListener('click', handleLogout);

  console.log('✅ Dashboard initialized for:', username, '(' + role + ')');
}

/**
 * عرض معلومات المستخدم
 */
function displayUserInfo() {
  userNameElement.textContent = username;

  // تحديد النص والأيقونة حسب الدور
  if (role === 'Admin') {
    userRoleElement.textContent = 'مسؤول النظام';
    userRoleIcon.textContent = '👑'; // تاج للمسؤول
  } else if (role === 'Cashier') {
    userRoleElement.textContent = 'موظف كاشير';
    userRoleIcon.textContent = '💼'; // حقيبة للموظف
  } else {
    userRoleElement.textContent = role;
    userRoleIcon.textContent = '👤';
  }
}

/**
 * معالجة تسجيل الخروج
 */
async function handleLogout() {
  // تأكيد الخروج
  const confirmed = confirm('هل أنت متأكد من تسجيل الخروج؟');

  if (!confirmed) {
    return;
  }

  // تعطيل الزر أثناء المعالجة
  logoutBtn.disabled = true;
  logoutBtn.innerHTML = '<span class="spinner"></span> جارٍ تسجيل الخروج...';

  try {
    // استدعاء API تسجيل الخروج
    const result = await window.electronAPI.auth.logout(parseInt(sessionId));

    if (result.success) {
      // مسح session storage
      sessionStorage.clear();

      // سيتم تحميل صفحة تسجيل الدخول تلقائياً من Main Process
      console.log('✅ Logged out successfully');

    } else {
      console.error('Logout failed:', result.error);
      alert('فشل تسجيل الخروج: ' + (result.error || 'خطأ غير معروف'));

      // إعادة تفعيل الزر
      logoutBtn.disabled = false;
      logoutBtn.innerHTML = '<span class="logout-icon">🚪</span><span>تسجيل الخروج</span>';
    }

  } catch (error) {
    console.error('Logout error:', error);
    alert('حدث خطأ أثناء تسجيل الخروج');

    // إعادة تفعيل الزر
    logoutBtn.disabled = false;
    logoutBtn.innerHTML = '<span class="logout-icon">🚪</span><span>تسجيل الخروج</span>';
  }
}

/**
 * التحقق من صلاحيات المستخدم
 * (ستستخدم في المراحل القادمة)
 */
async function checkPermission(requiredRole) {
  try {
    const result = await window.electronAPI.auth.checkPermission(
      parseInt(sessionId),
      requiredRole
    );

    return result.hasPermission;
  } catch (error) {
    console.error('Permission check error:', error);
    return false;
  }
}

/**
 * عرض معلومات إضافية عن النظام
 */
function displaySystemInfo() {
  console.log('='.repeat(50));
  console.log('📊 Shawarma Basel POS - System Info');
  console.log('='.repeat(50));
  console.log('✅ Phase 2 - Foundation & Architecture: COMPLETED');
  console.log('📦 Database Tables: 12');
  console.log('🔐 Security: bcrypt + Brute Force Protection');
  console.log('🌐 Language Support: RTL Arabic');
  console.log('🖥️  Display Mode: Fullscreen');
  console.log('💾 Database: SQLite (Offline-First)');
  console.log('👤 Current User:', username, '(' + role + ')');
  console.log('🆔 Session ID:', sessionId);
  console.log('='.repeat(50));
}

/**
 * تشغيل عند تحميل الصفحة
 */
window.addEventListener('DOMContentLoaded', () => {
  initializeDashboard();
  displaySystemInfo();
});

console.log('✅ Dashboard page loaded');
