const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const fs = require('fs');

// Database file path: backend/database.db
let dbPath = path.join(__dirname, '../database.db');

if (process.env.VERCEL) {
    // Vercel serverless environment has a read-only filesystem.
    // We must use /tmp for writeable database.
    const tempDbPath = path.join('/tmp', 'database.db');
    try {
        if (!fs.existsSync(tempDbPath)) {
            if (fs.existsSync(dbPath)) {
                fs.copyFileSync(dbPath, tempDbPath);
            }
        }
        dbPath = tempDbPath;
        console.log('Using writable database at /tmp/database.db');
    } catch (e) {
        console.error('Failed to copy database to /tmp:', e.message);
    }
}

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error connecting to SQLite database:', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        createTables();
    }
});

function createTables() {
    db.serialize(() => {
        // Users Table
        db.run(`
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                phone TEXT NOT NULL,
                password TEXT NOT NULL,
                diseases TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Appointments / Bookings Table
        db.run(`
            CREATE TABLE IF NOT EXISTS bookings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                patient_name TEXT NOT NULL,
                phone TEXT NOT NULL,
                email TEXT,
                date TEXT NOT NULL,
                doctor TEXT NOT NULL,
                time_slot TEXT NOT NULL,
                status TEXT DEFAULT 'Confirmed',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
            )
        `);

        // Checkout Orders Table
        db.run(`
            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                items TEXT NOT NULL,
                total REAL NOT NULL,
                status TEXT DEFAULT 'Processing',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
            )
        `);
        console.log('Database tables verified/created successfully.');
    });
}

module.exports = db;
