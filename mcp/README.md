# MCP server

Lets an AI app on your computer use Free Live Translator's dictionary and your study data.
Examples are Claude Desktop, LM Studio, or any [Model Context Protocol](https://modelcontextprotocol.io) client.
It can:

- look words up and explain sentences word by word;
- check your sentences and quiz you on words you know;
- add words to your reviews and export them for Anki;
- write notes with diagrams, which the app draws;
- say where things are in the app and what to do next.

These are the same tools as the in-app helper, minus the ones that move the app's pages.
Every reading and meaning comes from the app's own dictionary.

## Your data stays a file on your computer

The server works on a **workspace folder**:

1. In the app, open **Me → Transfer** and save a backup.
2. Put the backup in the workspace as `learn-backup.json`. You can skip this step to start empty.
3. The server reads it at start. After every change, such as words added or a note written, it writes the file
   back.
4. To take those changes into the app, import the file in **Me → Transfer**. The app shows what will be added
   before it merges.

The server never goes online. It reads the dictionary from the app's built content and listens only on this
computer.

## Set up

From the repository:

```bash
npm install
```

```bash
npm run content
```

```bash
npm run mcp:build
```

`npm run content` builds the dictionary into `public/content`. `npm run mcp:build` writes the server to
`mcp/dist/server.mjs`. Run it again after updating the app.

### Claude Desktop (and other apps that start a command)

Add this to the app's MCP settings, with your own paths:

```json
{
  "mcpServers": {
    "learn-chinese": {
      "command": "node",
      "args": [
        "/path/to/free-live-translator/mcp/dist/server.mjs",
        "--workspace",
        "/path/to/learn-chinese"
      ]
    }
  }
}
```

### Over HTTP

```bash
node mcp/dist/server.mjs --workspace ~/learn-chinese --http 8765
```

Connect your client to `http://127.0.0.1:8765/mcp` (Streamable HTTP).

The server answers only on 127.0.0.1. It refuses requests from web pages (any request with an `Origin` header)
and requests for other host names.

## Options

| Option                 | Default           | Meaning                            |
| ---------------------- | ----------------- | ---------------------------------- |
| `--workspace <folder>` | `~/learn-chinese` | Where `learn-backup.json` lives    |
| `--content <folder>`   | `public/content`  | The app's built content            |
| `--http <port>`        | off (stdio)       | Serve Streamable HTTP on 127.0.0.1 |

## Tools

| Tool               | What it does                                                                                    | Changes your data |
| ------------------ | ----------------------------------------------------------------------------------------------- | ----------------- |
| `lookup_word`      | Reading, meanings, HSK level and characters of a word. It says so when something is not a word. | no                |
| `explain_text`     | A sentence word by word, marking words you know                                                 | no                |
| `check_sentence`   | Words not in the dictionary and notes on word order                                             | no                |
| `quiz_me`          | One question from your own words; the answer is kept for after you reply                        | no                |
| `progress_summary` | Words known, days studied, lessons, reviews due                                                 | no                |
| `next_step`        | The next lesson or review to do                                                                 | no                |
| `app_guide`        | Where something is in the app and how to use it                                                 | no                |
| `add_to_review`    | Adds words to your review deck                                                                  | yes               |
| `make_note`        | Saves a note with diagrams (breakdown, tones, structure, table, steps)                          | yes               |
| `export_deck`      | Your review words as a tab-separated file for Anki                                              | no                |

Tests: `npx vitest run tests/mcp` drives the server with the MCP SDK's own client.
