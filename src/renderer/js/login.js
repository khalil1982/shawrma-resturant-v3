/**
 * Login Page JavaScript
 * معالجة تسجيل الدخول والتواصل مع Main Process
 */

// الحصول على العناصر
const loginForm = document.getElementById('loginForm');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const errorMessageDiv = document.getElementById('errorMessage');
const loginButton = loginForm.querySelector('button[type="submit"]');

// معالج إرسال النموذج
loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  // إخفاء رسالة الخطأ السابقة
  hideError();

  // الحصول على القيم
  const username = usernameInput.value.trim();
  const password = passwordInput.value;

  // التحقق من الحقول
  if (!username || !password) {
    showError('يرجى إدخال اسم المستخدم وكلمة المرور');
    return;
  }

  // تعطيل النموذج أثناء المعالجة
  setFormLoading(true);

  try {
    // استدعاء API تسجيل الدخول
    const result = await window.electronAPI.auth.login(username, password);

    if (result.success) {
      // تسجيل الدخول ناجح - حفظ Session ID
      sessionStorage.setItem('sessionId', result.sessionId);
      sessionStorage.setItem('userId', result.user.userId);
      sessionStorage.setItem('username', result.user.username);
      sessionStorage.setItem('role', result.user.role);

      // سيتم تحميل الصفحة الرئيسية تلقائياً من Main Process
      // عرض رسالة نجاح مؤقتة
      showSuccess('تسجيل دخول ناجح! جارٍ التحميل...');

    } else {
      // تسجيل الدخول فشل
      showError(result.error || 'فشل تسجيل الدخول');
      setFormLoading(false);

      // مسح كلمة المرور
      passwordInput.value = '';
      passwordInput.focus();
    }

  } catch (error) {
    console.error('Login error:', error);
    showError('حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى');
    setFormLoading(false);
  }
});

/**
 * عرض رسالة خطأ
 */
function showError(message) {
  errorMessageDiv.textContent = message;
  errorMessageDiv.className = 'error-message';
  errorMessageDiv.style.display = 'block';
}

/**
 * عرض رسالة نجاح
 */
function showSuccess(message) {
  errorMessageDiv.textContent = message;
  errorMessageDiv.className = 'success-message';
  errorMessageDiv.style.display = 'block';
}

/**
 * إخفاء رسالة الخطأ
 */
function hideError() {
  errorMessageDiv.style.display = 'none';
}

/**
 * تفعيل/تعطيل حالة التحميل
 */
function setFormLoading(isLoading) {
  loginButton.disabled = isLoading;
  usernameInput.disabled = isLoading;
  passwordInput.disabled = isLoading;

  if (isLoading) {
    loginButton.innerHTML = '<span class="spinner"></span> جارٍ تسجيل الدخول...';
  } else {
    loginButton.textContent = 'تسجيل الدخول';
  }
}

/**
 * Focus على حقل اسم المستخدم عند التحميل
 */
window.addEventListener('DOMContentLoaded', () => {
  usernameInput.focus();

  // مسح أي session سابقة
  sessionStorage.clear();
});

/**
 * التعامل مع Enter في الحقول
 */
usernameInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    passwordInput.focus();
  }
});

console.log('✅ Login page loaded');
