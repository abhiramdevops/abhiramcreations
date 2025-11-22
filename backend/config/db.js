const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, '../uploads');
const imagesDir = path.join(__dirname, '../uploads/images');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
if (!fs.existsSync(imagesDir)) {
  fs.mkdirSync(imagesDir, { recursive: true });
}

// Database path from environment or default
const dbPath = process.env.DB_PATH || path.join(__dirname, '../database.sqlite');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Could not connect to database:', err);
    console.error('Database path:', dbPath);
    process.exit(1);
  } else {
    console.log('Connected to SQLite database at:', dbPath);
  }
});

// Enable foreign keys and better error handling
db.configure('busyTimeout', 3000);
db.run('PRAGMA foreign_keys = ON');

// Create projects table if not exists (updated for store functionality)
const createProjectsTable = `
CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT,
  file_path TEXT NOT NULL,
  image_path TEXT,
  is_free INTEGER DEFAULT 1,
  price INTEGER DEFAULT 0,
  category TEXT DEFAULT 'template',
  file_type TEXT,
  file_size INTEGER,
  download_count INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
`;

// Create admin user table if not exists
const createAdminTable = `
CREATE TABLE IF NOT EXISTS admin (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
`;

// Create users table for customer accounts
const createUsersTable = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  full_name TEXT,
  is_verified INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
`;

// Create categories table for organizing store items
const createCategoriesTable = `
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  description TEXT,
  icon TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
`;

// Create purchases table for tracking paid downloads
const createPurchasesTable = `
CREATE TABLE IF NOT EXISTS purchases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  project_id INTEGER NOT NULL,
  amount INTEGER NOT NULL,
  payment_status TEXT DEFAULT 'pending',
  stripe_payment_id TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users (id),
  FOREIGN KEY (project_id) REFERENCES projects (id)
);
`;

// Create downloads table for tracking all downloads
const createDownloadsTable = `
CREATE TABLE IF NOT EXISTS downloads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  project_id INTEGER NOT NULL,
  download_type TEXT DEFAULT 'free',
  ip_address TEXT,
  user_agent TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users (id),
  FOREIGN KEY (project_id) REFERENCES projects (id)
);
`;

// Initialize database tables
db.serialize(() => {
  db.run(createProjectsTable, (err) => {
    if (err) {
      console.error('Error creating projects table:', err);
    } else {
      console.log('Projects table ready');
    }
  });
  
  db.run(createAdminTable, (err) => {
    if (err) {
      console.error('Error creating admin table:', err);
    } else {
      console.log('Admin table ready');
    }
  });

  db.run(createUsersTable, (err) => {
    if (err) {
      console.error('Error creating users table:', err);
    } else {
      console.log('Users table ready');
    }
  });

  db.run(createCategoriesTable, (err) => {
    if (err) {
      console.error('Error creating categories table:', err);
    } else {
      console.log('Categories table ready');
    }
  });

  db.run(createPurchasesTable, (err) => {
    if (err) {
      console.error('Error creating purchases table:', err);
    } else {
      console.log('Purchases table ready');
    }
  });

  db.run(createDownloadsTable, (err) => {
    if (err) {
      console.error('Error creating downloads table:', err);
    } else {
      console.log('Downloads table ready');
    }
  });

  // Insert default categories
  const defaultCategories = [
    { name: 'Video Templates', description: 'Premiere Pro, After Effects, and video editing templates', icon: '🎬' },
    { name: 'Project Files', description: 'Complete project files for various editing software', icon: '📁' },
    { name: 'Fonts', description: 'Typography and font collections', icon: '🔤' },
    { name: 'Effects', description: 'Video effects, transitions, and presets', icon: '✨' },
    { name: 'Graphics', description: 'Logos, overlays, and graphic elements', icon: '🎨' }
  ];

  defaultCategories.forEach(category => {
    db.run('INSERT OR IGNORE INTO categories (name, description, icon) VALUES (?, ?, ?)', 
      [category.name, category.description, category.icon]);
  });
});

module.exports = db; 