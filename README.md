# Milkyway Dashboard

A clean dashboard for the **Milkyway** project (AI context sharing via MCP).

Built with:
- **Python** (Flask)
- **HTML + CSS** (matching the Estacle-style purple theme)
- **SQLite** (local free database)

## Features

- Left sidebar with navigation (Dashboard, Memories, Projects, Connected AIs, History, Settings)
- Stats cards (Total Memories, Active Projects, Connected AIs)
- Recent Memories panel
- Recent Activity feed
- Sample data pre-loaded

## How to Run

```bash
cd milkyway_dashboard
python3 app.py
```

Then open: **http://127.0.0.1:5000**

## Project Structure

```
milkyway_dashboard/
├── app.py              # Flask backend + SQLite
├── milkyway.db         # SQLite database (auto-created)
├── templates/
│   ├── dashboard.html
│   ├── memories.html
│   ├── projects.html
│   └── ais.html
└── static/
    └── style.css       # Matching purple/lavender theme
```

## Color Theme

Same soft purple / lavender style as the reference:
- Primary accent: `#7c5cfc` / `#a78bfa`
- Sidebar & cards: clean white
- Background: light lavender `#f4f2f8`
- Active nav: soft purple highlight
