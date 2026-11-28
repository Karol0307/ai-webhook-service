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

async function analyzeWithGemini(text) {
    const apiKey = process.env.GEMINI_API_KEY;
    if(!apiKey){
        throw new error("Missing GEMINI_API_KEY in .env file");
    }

    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite';

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`

    const prompt = `Analyze the following customer message and return ONLY a valid JSON object (no markdown formatting, no additional text) with this exact schema:
{
  "summary": "A concise 1-sentence summary of the issue or inquiry in Polish",
  "category": "Choose strictly one value from: Błąd, Pytanie, Oferta"
}

Customer message:
"${text}"`;


    const response = await fetch(url, {
        method: 'POST',
        headers: {'Content-Type': 'application/json' },
        body: JSON.stringify({
            contents: [{ parts: [{ text: prompt}] }]
        })
    });

    if(!response.ok) {
        const errorDetails = await response.text();
        throw new Error(`Gemini API error (${response.status}): ${errorDetails}`);
    }

    const data = await response.json();
    const rawAiText = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if(!rawAiText){
        throw new Error("Empty response received from Gemini model");
    }

    const cleanedJson = rawAiText.replace(/```json|```/g, "").trim();
    return JSON.parse(cleanedJson);
}

app.get('/health', (req, res) => {
    res.status(200).json({status: 'ok', message: 'AI Webhook Service is running'});
});

app.post('/webhook', async (req, res) => {
    try{
        const{ source, text} = req.body;

        if(!text || typeof text !== 'string' || text.trim().length < 5) {
            return res.status(400).json({
                error: 'Invalid input. Field "text" is required and must be at least 5 characters LockManager.'
            });
        }

        const aiResult = await analyzeWithGemini(text.trim());

        const insertStmt = db.prepare(`
            INSERT INTO tickets (raw_text, summary, category)
            VALUES (?, ?, ?)
        `);

        const info = insertStmt.run(
            text.trim(),
            aiResult.summary || 'No summary provided',
            aiResult.category || 'Question'
        );

        return res.status(201).json({
            id: info.lastInsertRowid,
            source: source || 'unknown',
            raw_text: text.trim(),
            summary: aiResult.summary,
            category: aiResult.category,
            status: 'new'
        });
    }  catch (error) {
        console.error('Webhook processing error:', error.message);
        return res.status(500).json({
            error: 'Internal server error while processing the webhook or calling the AI service',
            details: error.message
        });
    }
})

app.get('/tickets', (req, res) =>{
    try {
        const {category} = req.query;

        let tickets;

        if(category){
            const stmt = db.prepare(`
                SELECT * FROM tickets
                WHERE category = ?
                ORDER BY created_at DESC
            `);
            tickets = stmt.all(category);
        } else{
            const stmt = db.prepare(`
                SELECT * FROM tickets
                ORDER BY created_at DESC
            `);
            tickets = stmt.all();
        }

        return res.status(200).json({
            count: tickets.length,
            tickets
        });
    } catch(error){
        console.error("Error fetching tickets:", error.message);
        return res.status(500).json({
            error: 'Internal servererror while fetching tickets from database'
        });
    }
});


app.listen(PORT, () => {
    console.log(`Serwer uruchomiony na http://localhost:${PORT}`);
});