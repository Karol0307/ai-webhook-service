import 'dotenv/config';
import express from 'express'
import Database from 'better-sqlite3';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

const db = new Database('webhooks.db');

db.exec(`
    CREATE TABLE IF NOT EXISTS tickets (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     raw_text TEXT NOT NULL,
     summary TEXT NOT NULL,
     category TEXT NOT NULL,
     status TEXT DEFAULT 'new',
     created_at DATETIME DEFAULT CURRENT_TIMESTAMP
   )
`);

app.get('/health', (req, res) => {
    res.status(200).json({status: 'ok', message: 'AI Webhook Service is running'});
});

app.listen(PORT, () => {
    console.log(`Serwer uruchomiony na http://localhost:${PORT}`);
});