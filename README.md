# VCS Mini Test — AI Text Summarizer

A simple AI tool built for the VCS mini test assignment. It accepts user text, sends it to the OpenAI API for summarization, and returns structured output in this format:

```json
{
  "summary": "<summarised text>",
  "word_count": 123,
  "key_points": ["point1", "point2", "point3"]
}
```

## Features

- Text input area
- Submit button
- Structured output section
- OpenAI-powered summarization
- Summary length selector
- Character counter
- Dark mode toggle
- Download JSON button
- Focus selector (general, business, technical)
- Max key points selector
- Action items and risks in the output
- Optional .txt upload

## Tech Stack

- Python
- FastAPI
- Vanilla HTML, CSS, and JavaScript
- OpenAI API

## Setup

1. Create a virtual environment (optional but recommended):

   ```bash
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   ```

2. Install dependencies:

   ```bash
   pip install -r requirements.txt
   ```

3. Create a `.env` file based on `.env.example`:

   ```env
   OPENAI_API_KEY=your_openai_api_key_here
   OPENAI_MODEL=gpt-4o-mini
   PORT=3000
   DEMO_MODE=0
   AUTO_DEMO_ON_QUOTA=1
   ```

4. Start the app:

   ```bash
   uvicorn main:app --reload --port 3000
   ```

5. Open `http://localhost:3000`

## How It Works

1. The user pastes text into the input box.
2. The frontend sends the text and selected summary length to `POST /api/summarize`.
3. The server calls the OpenAI API and requests structured JSON output.
4. The app renders both a visual summary card and raw JSON.

## Project Structure

```text
.
|-- public/
|   |-- index.html
|   |-- script.js
|   `-- styles.css
|-- .env.example
|-- .gitignore
|-- package.json
|-- README.md
`-- server.js
```

## Notes

- The app currently uses `gpt-4o-mini` by default, but you can swap in another OpenAI model via `OPENAI_MODEL` in `.env` or edit `main.py`.
- The backend uses the Responses API, which requires `openai` Python SDK `1.106.1` or later.
- If you set `DEMO_MODE=1`, the API call is skipped and a mock summary is returned for demos.
- If `AUTO_DEMO_ON_QUOTA=1`, the app falls back to a mock summary when the API returns a quota error.
- `word_count` is calculated from the original input text, as requested.
- If the API key is missing or invalid, the UI will show a clear error message.
