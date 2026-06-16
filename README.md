# BigQuery Release Notes Hub 🚀

A sleek, state-of-the-art web application to fetch, filter, search, and share Google BigQuery release notes. 

Built using a **Python Flask** backend and clean **Vanilla HTML, JavaScript, and CSS** on the frontend.

---

## Features

- 🔄 **Live XML Sync & In-Memory Cache**: Directly fetches the official GCP Atom RSS feed and parses it. Utilizes a 10-minute in-memory cache to guarantee rapid page loads while staying up to date.
- 🛠️ **Semantic Atom XML Parsing**: Slices compound date-entries into individual cards by categories: *Features*, *Changes*, *Issues/Fixes*, and *Deprecations*.
- 🔍 **Real-time Search & Filter**: Instantly search by keywords (e.g., "Gemini", "IAM", "SQL") and filter updates by category badge.
- 📊 **Summary Metrics**: Real-time statistics in the sidebar showing the exact composition of the release note feed.
- 🐦 **Individual & Multi-Select Tweeting**:
  - Click the **Tweet** button on any card to draft a structured, character-limit checked tweet for X (Twitter).
  - Select **multiple cards** using the interactive checkboxes to tweet a compiled summary digest of updates.
- 📋 **Copy Markdown Snip**: One-click copy format for pasting styled release notes into internal Slack, Teams, or Wiki changelogs.
- 💅 **Premium Dark-Theme Design**: Obsidian Slate theme with CSS backdrop blur filters, glowing gradients, hover responsiveness, and skeleton loaders.

---

## File Structure

```text
bq-release-notes/
├── app.py                  # Python Flask server (fetches & parses XML feed)
├── requirements.txt        # Flask dependency specification
├── templates/
│   └── index.html          # Main HTML structure (responsive, SEO optimal)
└── static/
    ├── css/
    │   └── style.css       # Obsidian Slate styling (Vanilla CSS, custom variables)
    └── js/
        └── main.js         # Client side logic (Atom DOM Parser, search index, X sharing)
```

---

## Installation & Setup

### 1. Set up a Python Virtual Environment
Creating an isolated environment is recommended to avoid package conflicts:

```powershell
# Create virtual environment
python -m venv venv

# Activate it (Windows PowerShell)
.\venv\Scripts\Activate.ps1

# Activate it (Command Prompt)
.\venv\Scripts\activate.bat
```

### 2. Install Dependencies
Install the required packages listed in `requirements.txt`:

```powershell
pip install -r requirements.txt
```

### 3. Run the Flask Server
Run the application locally:

```powershell
python app.py
```

By default, the server runs on `http://127.0.0.1:5000/`. Open this URL in your web browser.

---

## How Sharing to X (Twitter) Works

- Clicking share opens a modal compiling a pre-formatted tweet.
- The system automatically truncates long texts to fit within X's **280-character limit**, adding a `...` and appending tags/link.
- Multi-selecting items generates a list format:
  `📊 BigQuery Digest (June 15, 2026): 1️⃣ 🚀 Gemini Assistant... 2️⃣ 🛠️ Daily Quotas... Read details: URL`
- Clicking **Open in X** triggers a secure X Web Intent that populates your draft page in a new browser window.
