import os
import requests
from typing import List
import markdown
from dotenv import load_dotenv

from flask import Flask, jsonify, render_template, request
import re

# Load environment variables from .env file
load_dotenv()


def preprocess_markdown_for_email(text: str) -> str:
    """
    Preprocess Markdown text to ensure nested lists render properly in emails.
    """
    lines = text.split('\n')
    processed_lines = []
    
    for line in lines:
        # Ensure nested bullet points have proper spacing
        if re.match(r'^(\s+)\*', line):
            # Count indentation spaces and ensure it's a multiple of 4
            indent_match = re.match(r'^(\s+)', line)
            if indent_match:
                spaces = len(indent_match.group(1))
                # Normalize indentation to multiples of 4
                normalized_spaces = ((spaces + 2) // 4) * 4
                line = ' ' * normalized_spaces + line.lstrip()
        processed_lines.append(line)
    
    return '\n'.join(processed_lines)


def create_app() -> Flask:
    app = Flask(__name__)

    @app.route('/')
    def index():
        return render_template('index.html')

    @app.post('/api/summarize')
    def summarize():
        try:
            data = request.get_json(force=True, silent=False) or {}
            transcript: str = (data.get('transcript') or '').strip()
            user_prompt: str = (data.get('prompt') or '').strip()

            if not transcript:
                return jsonify({
                    'ok': False,
                    'error': 'Missing transcript text.'
                }), 400

            summary_text = generate_summary_with_gemini(transcript, user_prompt)
            return jsonify({'ok': True, 'summary': summary_text})
        except Exception as exc:  # noqa: BLE001
            return jsonify({'ok': False, 'error': str(exc)}), 500

    @app.post('/api/share')
    def share():
        try:
            data = request.get_json(force=True, silent=False) or {}
            summary: str = (data.get('summary') or '').strip()
            recipients_raw: str = (data.get('recipients') or '').strip()
            subject: str = (data.get('subject') or 'Meeting Summary').strip()

            if not summary:
                return jsonify({'ok': False, 'error': 'Missing summary text.'}), 400

            if not recipients_raw:
                return jsonify({'ok': False, 'error': 'Missing recipient email(s).'}), 400

            recipients: List[str] = [r.strip() for r in recipients_raw.split(',') if r.strip()]
            if not recipients:
                return jsonify({'ok': False, 'error': 'No valid recipient emails provided.'}), 400

            send_email_via_brevo(subject, summary, recipients)
            return jsonify({'ok': True, 'sent': recipients})
        except Exception as exc:  # noqa: BLE001
            return jsonify({'ok': False, 'error': str(exc)}), 500

    return app


def generate_summary_with_gemini(transcript: str, user_prompt: str) -> str:
    api_key = os.environ.get('GEMINI_API_KEY')
    if not api_key:
        raise RuntimeError(
            'GEMINI_API_KEY is not set. Please set it as an environment variable.'
        )

    # Import locally to avoid dependency issues when running without AI features
    import google.generativeai as genai  # type: ignore

    genai.configure(api_key=api_key)
    model_name = os.environ.get('MODEL_NAME', 'gemini-2.5-flash-lite')
    model = genai.GenerativeModel(model_name)

    instruction = (
        user_prompt
        or 'Provide a concise, structured summary with bullet points, key decisions, action items (with owners and deadlines if mentioned), and open questions.'
    )

    prompt = (
        f"You are an expert meeting note taker and summarizer.\n"
        f"Follow the instruction strictly.\n\n"
        f"Instruction: {instruction}\n\n"
        f"Transcript:\n{transcript}\n\n"
        f"Return only the summary in plain text."
    )

    response = model.generate_content(prompt)
    text = getattr(response, 'text', None)
    if not text:
        # Some SDK versions return candidates
        candidates = getattr(response, 'candidates', None)
        if candidates and candidates[0].content.parts:
            text = candidates[0].content.parts[0].text
    if not text:
        raise RuntimeError('No content returned by the model.')
    return text.strip()


def send_email_via_brevo(subject: str, body: str, recipients: List[str]) -> None:
    api_key = os.environ.get('BREVO_API_KEY')
    sender_email = os.environ.get('BREVO_SENDER_EMAIL')
    sender_name = os.environ.get('BREVO_SENDER_NAME', 'Meeting Summarizer')

    if not api_key:
        raise RuntimeError('BREVO_API_KEY is not set. Please set it as an environment variable.')
    
    if not sender_email:
        raise RuntimeError('BREVO_SENDER_EMAIL is not set. Please set it as an environment variable.')

    # Convert recipients to Brevo format
    to_recipients = [{'email': email.strip()} for email in recipients]

    # Convert Markdown to HTML for better email rendering
    # Preprocess the markdown to fix nested list formatting
    processed_body = preprocess_markdown_for_email(body)
    
    # Debug: Print original and processed markdown for troubleshooting
    print("=== Original Markdown ===")
    print(repr(body))
    print("=== Processed Markdown ===")
    print(repr(processed_body))
    
    html_body = markdown.markdown(
        processed_body,
        extensions=['nl2br', 'tables', 'fenced_code', 'sane_lists'],
        tab_length=4,
        extension_configs={
            'sane_lists': {},
        }
    )
    
    # Debug: Print converted HTML for troubleshooting
    print("=== Converted HTML ===")
    print(html_body)
    print("========================")
    
    # Add basic email styling
    styled_html = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
            body {{ 
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
                line-height: 1.6;
                color: #333;
                max-width: 600px;
                margin: 0 auto;
                padding: 20px;
            }}
            h1, h2, h3 {{ color: #2c3e50; margin-top: 24px; }}
            h1 {{ border-bottom: 2px solid #3498db; padding-bottom: 8px; }}
            h2 {{ border-bottom: 1px solid #bdc3c7; padding-bottom: 4px; }}
            ul, ol {{ 
                padding-left: 20px; 
                margin: 8px 0;
            }}
            li {{ 
                margin-bottom: 6px; 
                line-height: 1.4;
            }}
            ul ul, ol ol, ul ol, ol ul {{
                margin: 4px 0;
                padding-left: 24px;
            }}
            li li {{
                margin-bottom: 4px;
                font-size: 0.95em;
            }}
            code {{ 
                background-color: #f8f9fa; 
                padding: 2px 4px; 
                border-radius: 3px; 
                font-family: 'Courier New', monospace;
            }}
            pre {{ 
                background-color: #f8f9fa; 
                padding: 12px; 
                border-radius: 4px; 
                border-left: 4px solid #3498db;
                overflow-x: auto;
            }}
            blockquote {{ 
                border-left: 4px solid #bdc3c7; 
                margin: 0; 
                padding-left: 16px; 
                color: #7f8c8d;
            }}
            table {{ 
                border-collapse: collapse; 
                width: 100%; 
                margin: 16px 0;
            }}
            th, td {{ 
                border: 1px solid #bdc3c7; 
                padding: 8px 12px; 
                text-align: left;
            }}
            th {{ background-color: #ecf0f1; }}
            .footer {{ 
                margin-top: 32px; 
                padding-top: 16px; 
                border-top: 1px solid #bdc3c7; 
                font-size: 12px; 
                color: #95a5a6;
            }}
        </style>
    </head>
    <body>
        {html_body}
        <div class="footer">
            <p>Generated by AI Meeting Summarizer</p>
        </div>
    </body>
    </html>
    """

    # Prepare email data for Brevo transactional API
    email_data = {
        'sender': {
            'name': sender_name,
            'email': sender_email
        },
        'to': to_recipients,
        'subject': subject,
        'textContent': body,  # Keep original text for plain text clients
        'htmlContent': styled_html
    }

    headers = {
        'api-key': api_key,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
    }

    # Use Brevo transactional email API
    response = requests.post(
        'https://api.brevo.com/v3/smtp/email',
        json=email_data,
        headers=headers,
        timeout=30
    )

    if not response.ok:
        error_detail = response.text
        try:
            error_json = response.json()
            error_detail = error_json.get('message', error_detail)
        except:
            print(f'Brevo API error: {response.status_code} - {error_detail}')
        raise RuntimeError(f'Brevo API error: {response.status_code} - {error_detail}')
    else:
        print(f'Email sent successfully to {recipients}')
        print(response.json())


app = create_app()

if __name__ == '__main__':
    # For local development only
    app.run(host='0.0.0.0', port=int(os.environ.get('PORT', '5000')))