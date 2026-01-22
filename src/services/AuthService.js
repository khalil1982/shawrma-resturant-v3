const bcrypt = require('bcrypt');

/**
 * خدمة المصادقة - إدارة تسجيل الدخول/الخروج
 * مع حماية ضد Brute Force Attacks
 */
class AuthService {
  constructor(databaseService) {
    this.db = databaseService.getDatabase();
    this.SALT_ROUNDS = 10;
    this.MAX_FAILED_ATTEMPTS = 3;
    this.LOCK_DURATION_MINUTES = 15;
  }

  /**
   * تسجيل الدخول
   * @param {string} username
   * @param {string} password
   * @returns {Object} { success, sessionId, user, error }
   */
  async login(username, password) {
    try {
      // 1. الحصول على بيانات المستخدم
      const user = this.db.prepare(`
        SELECT user_id, username, password_hash, role, failed_login_attempts, locked_until, is_active
        FROM Users
        WHERE username = ?
      `).get(username);

      if (!user) {
        return {
          success: false,
          error: 'اسم المستخدم أو كلمة المرور غير صحيحة'
        };
      }

      // 2. التحقق من حالة الحساب
      if (!user.is_active) {
        return {
          success: false,
          error: 'هذا الحساب معطل. يرجى الاتصال بالمسؤول'
        };
      }

      // 3. التحقق من قفل الحساب (Brute Force Protection)
      if (user.locked_until) {
        const lockedUntil = new Date(user.locked_until);
        const now = new Date();

        if (now < lockedUntil) {
          const minutesLeft = Math.ceil((lockedUntil - now) / 1000 / 60);
          return {
            success: false,
            error: `الحساب مقفل. حاول مرة أخرى بعد ${minutesLeft} دقيقة`
          };
        } else {
          // انتهت فترة القفل، إعادة تعيين المحاولات
          this.resetFailedAttempts(user.user_id);
        }
      }

      // 4. التحقق من كلمة المرور
      const passwordMatch = await bcrypt.compare(password, user.password_hash);

      if (!passwordMatch) {
        // كلمة مرور خاطئة - زيادة عداد المحاولات الفاشلة
        await this.handleFailedLogin(user.user_id, user.failed_login_attempts);

        return {
          success: false,
          error: 'اسم المستخدم أو كلمة المرور غير صحيحة'
        };
      }

      // 5. تسجيل الدخول ناجح - إعادة تعيين المحاولات الفاشلة
      this.resetFailedAttempts(user.user_id);

      // 6. إنشاء جلسة جديدة
      const sessionResult = this.db.prepare(`
        INSERT INTO Sessions (user_id, login_time, is_active)
        VALUES (?, CURRENT_TIMESTAMP, 1)
      `).run(user.user_id);

      const sessionId = sessionResult.lastInsertRowid;

      // 7. تسجيل في Audit Log
      this.logAction(user.user_id, 'LOGIN', 'Users', user.user_id, null, { username: user.username });

      return {
        success: true,
        sessionId: sessionId,
        user: {
          userId: user.user_id,
          username: user.username,
          role: user.role
        }
      };

    } catch (error) {
      console.error('❌ Login error:', error);
      return {
        success: false,
        error: 'حدث خطأ أثناء تسجيل الدخول'
      };
    }
  }

  /**
   * معالجة محاولة تسجيل دخول فاشلة
   */
  async handleFailedLogin(userId, currentAttempts) {
    const newAttempts = currentAttempts + 1;

    if (newAttempts >= this.MAX_FAILED_ATTEMPTS) {
      // قفل الحساب لمدة محددة
      const lockUntil = new Date();
      lockUntil.setMinutes(lockUntil.getMinutes() + this.LOCK_DURATION_MINUTES);

      this.db.prepare(`
        UPDATE Users
        SET failed_login_attempts = ?,
            locked_until = ?
        WHERE user_id = ?
      `).run(newAttempts, lockUntil.toISOString(), userId);

      console.log(`⚠️  User ${userId} locked until ${lockUntil}`);
    } else {
      // زيادة عداد المحاولات فقط
      this.db.prepare(`
        UPDATE Users
        SET failed_login_attempts = ?
        WHERE user_id = ?
      `).run(newAttempts, userId);

      console.log(`⚠️  Failed login attempt ${newAttempts}/${this.MAX_FAILED_ATTEMPTS} for user ${userId}`);
    }
  }

  /**
   * إعادة تعيين المحاولات الفاشلة
   */
  resetFailedAttempts(userId) {
    this.db.prepare(`
      UPDATE Users
      SET failed_login_attempts = 0,
          locked_until = NULL
      WHERE user_id = ?
    `).run(userId);
  }

  /**
   * تسجيل الخروج
   * @param {number} sessionId
   * @returns {Object} { success, error }
   */
  async logout(sessionId) {
    try {
      // 1. الحصول على معلومات الجلسة
      const session = this.db.prepare(`
        SELECT user_id, is_active
        FROM Sessions
        WHERE session_id = ?
      `).get(sessionId);

      if (!session) {
        return {
          success: false,
          error: 'الجلسة غير موجودة'
        };
      }

      if (!session.is_active) {
        return {
          success: false,
          error: 'الجلسة منتهية بالفعل'
        };
      }

      // 2. إنهاء الجلسة
      this.db.prepare(`
        UPDATE Sessions
        SET logout_time = CURRENT_TIMESTAMP,
            is_active = 0
        WHERE session_id = ?
      `).run(sessionId);

      // 3. تسجيل في Audit Log
      this.logAction(session.user_id, 'LOGOUT', 'Sessions', sessionId, null, null);

      return {
        success: true
      };

    } catch (error) {
      console.error('❌ Logout error:', error);
      return {
        success: false,
        error: 'حدث خطأ أثناء تسجيل الخروج'
      };
    }
  }

  /**
   * الحصول على معلومات المستخدم الحالي
   * @param {number} sessionId
   * @returns {Object} { success, user, error }
   */
  async getCurrentUser(sessionId) {
    try {
      const result = this.db.prepare(`
        SELECT u.user_id, u.username, u.role, s.login_time
        FROM Sessions s
        INNER JOIN Users u ON s.user_id = u.user_id
        WHERE s.session_id = ? AND s.is_active = 1
      `).get(sessionId);

      if (!result) {
        return {
          success: false,
          error: 'الجلسة غير صالحة أو منتهية'
        };
      }

      return {
        success: true,
        user: {
          userId: result.user_id,
          username: result.username,
          role: result.role,
          loginTime: result.login_time
        }
      };

    } catch (error) {
      console.error('❌ Get current user error:', error);
      return {
        success: false,
        error: 'حدث خطأ'
      };
    }
  }

  /**
   * التحقق من صلاحيات المستخدم
   * @param {number} sessionId
   * @param {string} requiredRole - 'Admin' or 'Cashier'
   * @returns {Object} { success, hasPermission, error }
   */
  async checkPermission(sessionId, requiredRole) {
    try {
      const userResult = await this.getCurrentUser(sessionId);

      if (!userResult.success) {
        return {
          success: false,
          hasPermission: false,
          error: userResult.error
        };
      }

      const user = userResult.user;

      // Admin له جميع الصلاحيات
      if (user.role === 'Admin') {
        return {
          success: true,
          hasPermission: true
        };
      }

      // التحقق من الصلاحية المطلوبة
      const hasPermission = user.role === requiredRole;

      return {
        success: true,
        hasPermission: hasPermission,
        error: hasPermission ? null : 'ليس لديك صلاحية للقيام بهذا الإجراء'
      };

    } catch (error) {
      console.error('❌ Check permission error:', error);
      return {
        success: false,
        hasPermission: false,
        error: 'حدث خطأ'
      };
    }
  }

  /**
   * تسجيل إجراء في Audit Log
   */
  logAction(userId, actionType, tableName, recordId, oldValue, newValue) {
    try {
      this.db.prepare(`
        INSERT INTO Audit_Log (user_id, action_type, table_name, record_id, old_value, new_value, timestamp)
        VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `).run(
        userId,
        actionType,
        tableName,
        recordId,
        oldValue ? JSON.stringify(oldValue) : null,
        newValue ? JSON.stringify(newValue) : null
      );
    } catch (error) {
      console.error('❌ Audit log error:', error);
    }
  }

  /**
   * تغيير كلمة المرور (للمستخدم الحالي أو Admin)
   */
  async changePassword(sessionId, oldPassword, newPassword) {
    try {
      const userResult = await this.getCurrentUser(sessionId);

      if (!userResult.success) {
        return {
          success: false,
          error: userResult.error
        };
      }

      const user = this.db.prepare(`
        SELECT password_hash
        FROM Users
        WHERE user_id = ?
      `).get(userResult.user.userId);

      // التحقق من كلمة المرور القديمة
      const passwordMatch = await bcrypt.compare(oldPassword, user.password_hash);

      if (!passwordMatch) {
        return {
          success: false,
          error: 'كلمة المرور القديمة غير صحيحة'
        };
      }

      // تشفير كلمة المرور الجديدة
      const newPasswordHash = await bcrypt.hash(newPassword, this.SALT_ROUNDS);

      // تحديث كلمة المرور
      this.db.prepare(`
        UPDATE Users
        SET password_hash = ?
        WHERE user_id = ?
      `).run(newPasswordHash, userResult.user.userId);

      // تسجيل في Audit Log
      this.logAction(userResult.user.userId, 'UPDATE', 'Users', userResult.user.userId, null, { action: 'password_changed' });

      return {
        success: true
      };

    } catch (error) {
      console.error('❌ Change password error:', error);
      return {
        success: false,
        error: 'حدث خطأ أثناء تغيير كلمة المرور'
      };
    }
  }
}

module.exports = AuthService;
