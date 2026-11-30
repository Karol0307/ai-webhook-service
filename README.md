# AI Webhook Service

A lightweight Node.js & Express backend integration service that receives incoming customer messages via a REST webhook, analyzes and categorizes them using the **Google Gemini API**, and persists structured tickets in a relational **SQLite** database.

## Architecture & Data Flow

```text
[External System / Form]
         │
         ▼  POST /webhook (JSON payload)
[Express.js REST API] ──► Input Validation (400 Bad Request on invalid payload)
         │
         ▼  Prompt Engineering (enforced JSON schema)
[Google Gemini LLM API] ──► Generates 1-sentence summary & category (Bug / Question / Offer)
         │
         ▼  Parameterized SQL Query (Prepared Statement)
[SQLite Database (webhooks.db)]
         │
         ▼  GET /tickets (?category=...)
[JSON Response to Client / Dashboard]
```

## Tech Stack

- **Runtime & Framework:** Node.js (ES Modules), Express.js
- **Database:** SQLite (`better-sqlite3`) with parameterized SQL queries (SQL Injection protection)
- **AI Integration:** Google Gemini API (`generateContent` via native `fetch`)
- **Configuration & Testing:** `dotenv`, Postman Collection v2.1, Git

## Database Schema

Upon startup, the service automatically initializes the `tickets` table if it does not exist:

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Unique ticket identifier |
| `raw_text` | `TEXT` | `NOT NULL` | Original incoming message content |
| `summary` | `TEXT` | `NOT NULL` | AI-generated 1-sentence summary |
| `category` | `TEXT` | `NOT NULL` | AI-assigned category (`Bug`, `Question`, `Offer`) |
| `status` | `TEXT` | `DEFAULT 'new'` | Current processing status |
| `created_at` | `DATETIME` | `DEFAULT CURRENT_TIMESTAMP` | Record creation timestamp |

## Getting Started

### 1. Clone the repository and install dependencies
```bash
git clone [https://github.com/Karol0307/ai-webhook-service.git](https://github.com/Karol0307/ai-webhook-service.git)
cd ai-webhook-service
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env` and add your Google AI Studio API key:
```bash
cp .env.example .env
```

```env
PORT=3000
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
```

### 3. Run the server
```bash
npm start
```
The API will be available at `http://localhost:3000`.

## API Endpoints

### `GET /health`
Health check endpoint verifying server availability.
- **Response (`200 OK`):**
```json
{
  "status": "ok",
  "message": "AI Webhook Service is running"
}
```

### `POST /webhook`
Receives an external event, analyzes `text` via Gemini AI, and stores the ticket in SQLite.
- **Request Body:**
```json
{
  "source": "web_form",
  "text": "Hello, since this morning I cannot log into the customer dashboard, it throws a 503 error."
}
```
- **Response (`201 Created`):**
```json
{
  "id": 1,
  "source": "web_form",
  "raw_text": "Hello, since this morning I cannot log into the customer dashboard, it throws a 503 error.",
  "summary": "The customer cannot log into the dashboard due to a 503 error.",
  "category": "Bug",
  "status": "new"
}
```
- **Error Responses:** `400 Bad Request` (missing or too short `text` field), `500 Internal Server Error` (external API or database failure).

### `GET /tickets`
Retrieves stored tickets sorted by newest first, with optional category filtering (`?category=Bug`).
- **Response (`200 OK`):**
```json
{
  "count": 1,
  "tickets": [
    {
      "id": 1,
      "raw_text": "Hello, since this morning I cannot log into the customer dashboard, it throws a 503 error.",
      "summary": "The customer cannot log into the dashboard due to a 503 error.",
      "category": "Bug",
      "status": "new",
      "created_at": "2026-11-28 17:15:00"
    }
  ]
}
```

## Testing with Postman
Import the included `postman_collection.json` file into Postman to run pre-configured requests for health checks, valid webhook submissions, `400` validation errors, and category filtering.