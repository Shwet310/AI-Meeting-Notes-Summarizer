# AI Meeting Notes Summarizer

A minimal full-stack Flask app to upload a transcript, generate an AI-powered summary with Gemini, edit it, and share via email.

## Features
- Upload `.txt` transcript or paste text
- Custom instruction prompt to influence summarization
- AI summary generation using Gemini
- Editable summary textarea
- Share via email to multiple recipients

## Tech Stack
- Backend: Flask (Python)
- AI: Google Gemini (configurable model via `MODEL_NAME`, defaults to `gemini-2.5-flash-lite`)
- Frontend: Plain HTML + vanilla JS + minimal CSS
- Email: Brevo (Sendinblue) API via `requests`

## Local Setup

1) Python environment
```bash
python -m venv .venv
. .venv/Scripts/activate  # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

2) Environment variables
Copy `env.example` to `.env` and update with your values:
```bash
cp env.example .env
```

Then edit `.env` file with your actual credentials:
```
GEMINI_API_KEY=your_google_generative_ai_key
MODEL_NAME=gemini-2.5-flash-lite
BREVO_API_KEY=your_brevo_api_key
BREVO_SENDER_EMAIL=your_verified_sender@domain.com
BREVO_SENDER_NAME=Your App Name
PORT=5000
```

**Note**: Never commit your `.env` file to version control. It's already added to `.gitignore`.

3) Run
```bash
python app.py
```
Open `http://localhost:5000`.

## Deployment
- Use Render/Heroku/Fly.io/PythonAnywhere.
- Ensure env vars above are configured.
- Use `gunicorn` entry: `web: gunicorn app:app` (Procfile included).
