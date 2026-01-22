const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

/**
 * خدمة قاعدة البيانات - إدارة SQLite
 * يحتوي على 12 جدول حسب BRD
 */
class DatabaseService {
  constructor() {
    const dbDir = path.join(__dirname, '../../data');

    // إنشاء مجلد data إذا لم يكن موجوداً
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }

    const dbPath = path.join(dbDir, 'shawarma_basel.db');
    this.db = new Database(dbPath);

    // تفعيل Foreign Keys
    this.db.pragma('foreign_keys = ON');

    console.log('✅ Database connected:', dbPath);
  }

  /**
   * تهيئة قاعدة البيانات وإنشاء جميع الجداول
   */
  initialize() {
    console.log('🔧 Initializing database schema...');

    // 1. جدول المستخدمين
    this.createUsersTable();

    // 2. جدول الجلسات
    this.createSessionsTable();

    // 3. جدول الورديات
    this.createShiftsTable();

    // 4. جدول الطاولات
    this.createTablesTable();

    // 5. جدول الطلبات
    this.createOrdersTable();

    // 6. جدول أصناف الطلب
    this.createOrderItemsTable();

    // 7. جدول الأصناف
    this.createProductsTable();

    // 8. جدول التصنيفات
    this.createCategoriesTable();

    // 9. جدول المصاريف
    this.createExpensesTable();

    // 10. جدول المشتريات
    this.createPurchasesTable();

    // 11. جدول الفروقات المالية
    this.createCashDifferencesTable();

    // 12. جدول سجل التدقيق
    this.createAuditLogTable();

    // إضافة بيانات افتراضية
    this.seedDefaultData();

    console.log('✅ Database schema initialized successfully!');
  }

  /**
   * 1. Users (المستخدمين)
   */
  createUsersTable() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS Users (
        user_id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('Admin', 'Cashier')),
        failed_login_attempts INTEGER DEFAULT 0,
        locked_until DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        is_active INTEGER DEFAULT 1
      )
    `);
    console.log('✅ Table created: Users');
  }

  /**
   * 2. Sessions (الجلسات)
   */
  createSessionsTable() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS Sessions (
        session_id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        login_time DATETIME DEFAULT CURRENT_TIMESTAMP,
        logout_time DATETIME,
        ip_address TEXT,
        is_active INTEGER DEFAULT 1,
        FOREIGN KEY (user_id) REFERENCES Users(user_id)
      )
    `);
    console.log('✅ Table created: Sessions');
  }

  /**
   * 3. Shifts (الورديات)
   */
  createShiftsTable() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS Shifts (
        shift_id INTEGER PRIMARY KEY AUTOINCREMENT,
        shift_type TEXT NOT NULL CHECK(shift_type IN ('Morning', 'Evening')),
        opened_by INTEGER NOT NULL,
        opened_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        closed_by INTEGER,
        closed_at DATETIME,
        status TEXT NOT NULL DEFAULT 'Active' CHECK(status IN ('Active', 'Closed')),
        FOREIGN KEY (opened_by) REFERENCES Users(user_id),
        FOREIGN KEY (closed_by) REFERENCES Users(user_id)
      )
    `);
    console.log('✅ Table created: Shifts');
  }

  /**
   * 4. Tables (الطاولات)
   */
  createTablesTable() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS Tables (
        table_id INTEGER PRIMARY KEY AUTOINCREMENT,
        table_number INTEGER UNIQUE NOT NULL,
        status TEXT NOT NULL DEFAULT 'Available' CHECK(status IN ('Available', 'Occupied')),
        is_active INTEGER DEFAULT 1
      )
    `);
    console.log('✅ Table created: Tables');
  }

  /**
   * 5. Orders (الطلبات)
   */
  createOrdersTable() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS Orders (
        order_id INTEGER PRIMARY KEY AUTOINCREMENT,
        shift_id INTEGER NOT NULL,
        order_type TEXT NOT NULL CHECK(order_type IN ('Dine-in', 'Takeaway', 'Delivery')),
        table_id INTEGER,
        created_by INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        total_amount REAL DEFAULT 0,
        discount_amount REAL DEFAULT 0,
        final_amount REAL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'Open' CHECK(status IN ('Open', 'Closed', 'Cancelled')),
        FOREIGN KEY (shift_id) REFERENCES Shifts(shift_id),
        FOREIGN KEY (table_id) REFERENCES Tables(table_id),
        FOREIGN KEY (created_by) REFERENCES Users(user_id)
      )
    `);
    console.log('✅ Table created: Orders');
  }

  /**
   * 6. Order_Items (أصناف الطلب)
   */
  createOrderItemsTable() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS Order_Items (
        item_id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        quantity INTEGER NOT NULL,
        unit_price REAL NOT NULL,
        total_price REAL NOT NULL,
        FOREIGN KEY (order_id) REFERENCES Orders(order_id),
        FOREIGN KEY (product_id) REFERENCES Products(product_id)
      )
    `);
    console.log('✅ Table created: Order_Items');
  }

  /**
   * 7. Products (الأصناف)
   */
  createProductsTable() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS Products (
        product_id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_name_ar TEXT NOT NULL,
        product_name_en TEXT NOT NULL,
        category_id INTEGER NOT NULL,
        price REAL NOT NULL,
        is_active INTEGER DEFAULT 1,
        FOREIGN KEY (category_id) REFERENCES Categories(category_id)
      )
    `);
    console.log('✅ Table created: Products');
  }

  /**
   * 8. Categories (التصنيفات)
   */
  createCategoriesTable() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS Categories (
        category_id INTEGER PRIMARY KEY AUTOINCREMENT,
        category_name_ar TEXT NOT NULL,
        category_name_en TEXT NOT NULL,
        icon_name TEXT,
        sort_order INTEGER DEFAULT 0,
        is_active INTEGER DEFAULT 1
      )
    `);
    console.log('✅ Table created: Categories');
  }

  /**
   * 9. Expenses (المصاريف)
   */
  createExpensesTable() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS Expenses (
        expense_id INTEGER PRIMARY KEY AUTOINCREMENT,
        shift_id INTEGER NOT NULL,
        expense_type TEXT NOT NULL,
        amount REAL NOT NULL,
        description TEXT,
        created_by INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (shift_id) REFERENCES Shifts(shift_id),
        FOREIGN KEY (created_by) REFERENCES Users(user_id)
      )
    `);
    console.log('✅ Table created: Expenses');
  }

  /**
   * 10. Purchases (المشتريات)
   */
  createPurchasesTable() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS Purchases (
        purchase_id INTEGER PRIMARY KEY AUTOINCREMENT,
        shift_id INTEGER NOT NULL,
        supplier_name TEXT NOT NULL,
        amount REAL NOT NULL,
        description TEXT,
        created_by INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (shift_id) REFERENCES Shifts(shift_id),
        FOREIGN KEY (created_by) REFERENCES Users(user_id)
      )
    `);
    console.log('✅ Table created: Purchases');
  }

  /**
   * 11. Cash_Differences (الفروقات المالية)
   */
  createCashDifferencesTable() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS Cash_Differences (
        difference_id INTEGER PRIMARY KEY AUTOINCREMENT,
        shift_id INTEGER NOT NULL,
        expected_amount REAL NOT NULL,
        actual_amount REAL NOT NULL,
        difference_amount REAL NOT NULL,
        reason TEXT,
        approved_by INTEGER,
        approved_at DATETIME,
        FOREIGN KEY (shift_id) REFERENCES Shifts(shift_id),
        FOREIGN KEY (approved_by) REFERENCES Users(user_id)
      )
    `);
    console.log('✅ Table created: Cash_Differences');
  }

  /**
   * 12. Audit_Log (سجل التدقيق)
   */
  createAuditLogTable() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS Audit_Log (
        log_id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        action_type TEXT NOT NULL CHECK(action_type IN ('LOGIN', 'LOGOUT', 'CREATE', 'UPDATE', 'DELETE', 'ADJUSTMENT')),
        table_name TEXT,
        record_id INTEGER,
        old_value TEXT,
        new_value TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES Users(user_id)
      )
    `);
    console.log('✅ Table created: Audit_Log');
  }

  /**
   * إضافة بيانات افتراضية
   */
  seedDefaultData() {
    // التحقق من وجود مستخدم Admin
    const adminExists = this.db.prepare('SELECT COUNT(*) as count FROM Users WHERE role = ?').get('Admin');

    if (adminExists.count === 0) {
      console.log('🌱 Seeding default data...');

      // ملاحظة: سيتم تشفير كلمة المرور بـ bcrypt في AuthService
      // هنا فقط نضع placeholder، وسيتم تحديثها عند أول تشغيل
      const bcrypt = require('bcrypt');
      const adminPasswordHash = bcrypt.hashSync('admin123', 10);
      const cashierPasswordHash = bcrypt.hashSync('cashier123', 10);

      this.db.prepare(`
        INSERT INTO Users (username, password_hash, role)
        VALUES (?, ?, ?)
      `).run('admin', adminPasswordHash, 'Admin');

      this.db.prepare(`
        INSERT INTO Users (username, password_hash, role)
        VALUES (?, ?, ?)
      `).run('cashier', cashierPasswordHash, 'Cashier');

      // إضافة تصنيفات افتراضية
      const categories = [
        { ar: 'شاورما', en: 'Shawarma', icon: '🥙' },
        { ar: 'مشروبات', en: 'Drinks', icon: '🥤' },
        { ar: 'مقبلات', en: 'Appetizers', icon: '🍟' },
        { ar: 'حلويات', en: 'Desserts', icon: '🍰' }
      ];

      categories.forEach((cat, index) => {
        this.db.prepare(`
          INSERT INTO Categories (category_name_ar, category_name_en, icon_name, sort_order)
          VALUES (?, ?, ?, ?)
        `).run(cat.ar, cat.en, cat.icon, index);
      });

      // إضافة منتجات افتراضية
      const products = [
        { ar: 'شاورما دجاج', en: 'Chicken Shawarma', category: 1, price: 25.00 },
        { ar: 'شاورما لحم', en: 'Beef Shawarma', category: 1, price: 30.00 },
        { ar: 'كوكاكولا', en: 'Coca Cola', category: 2, price: 5.00 },
        { ar: 'بطاطس مقلية', en: 'French Fries', category: 3, price: 10.00 }
      ];

      products.forEach(prod => {
        this.db.prepare(`
          INSERT INTO Products (product_name_ar, product_name_en, category_id, price)
          VALUES (?, ?, ?, ?)
        `).run(prod.ar, prod.en, prod.category, prod.price);
      });

      // إضافة طاولات افتراضية (10 طاولات)
      for (let i = 1; i <= 10; i++) {
        this.db.prepare(`
          INSERT INTO Tables (table_number, status)
          VALUES (?, 'Available')
        `).run(i);
      }

      console.log('✅ Default data seeded successfully!');
    } else {
      console.log('ℹ️  Default data already exists, skipping seed...');
    }
  }

  /**
   * الحصول على instance قاعدة البيانات
   */
  getDatabase() {
    return this.db;
  }

  /**
   * إغلاق الاتصال بقاعدة البيانات
   */
  close() {
    this.db.close();
    console.log('❌ Database connection closed');
  }
}

module.exports = DatabaseService;
