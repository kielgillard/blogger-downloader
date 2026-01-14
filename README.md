# resef

A command-line tool to convert Edward Feser's Blogger posts to markdown format, organized by year and month.

## Installation

1. Install dependencies:
```bash
npm install
```

2. Make the script executable (optional, for direct execution):
```bash
chmod +x index.js
```

## Usage

Run the tool with your Blogger API key:

```bash
node index.js --key YOUR_API_KEY
```

Or using the short form:

```bash
node index.js -k YOUR_API_KEY
```

If installed globally (via `npm link` or `npm install -g`), you can run:

```bash
resef --key YOUR_API_KEY
```

## How it works

1. The tool fetches all posts from the Blogger blog (ID: `8954608646904080796`)
2. Creates or clears an `Output` folder in the current working directory
3. For each post:
   - Extracts the published date and creates a year/month subfolder (e.g., `2026-01`)
   - Extracts the filename from the post URL
   - Converts the HTML content to markdown using Turndown
   - Saves the markdown file in the appropriate year/month folder
4. If HTML-to-markdown conversion fails, saves the HTML file instead and logs the path
5. Handles pagination automatically to fetch all posts

## Output Structure

```
Output/
├── 2026-01/
│   ├── church-history-does-not-support-trumps.md
│   └── another-post.md
├── 2025-12/
│   └── some-post.md
└── ...
```

## Getting a Blogger API Key

1. Go to the [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable the Blogger API v3
4. Create credentials (API Key)
5. Use the API key with this tool

## Requirements

- Node.js (v14 or higher recommended)
- A valid Blogger API key
