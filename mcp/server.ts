/**
 * An MCP server for Free Live Translator: lets an AI app on your computer
 * (Claude Desktop, LM Studio, any MCP client) look words up, explain
 * sentences, quiz you, add words to your reviews and write notes, using the
 * app's own dictionary and your progress from a backup file.
 *
 *   npm run mcp:build                                         (once, and after updates)
 *   node mcp/dist/server.mjs --workspace ~/learn-chinese           (stdio, for desktop apps)
 *   node mcp/dist/server.mjs --workspace ~/learn-chinese --http 8765 (http://127.0.0.1:8765/mcp)
 *
 * Put a backup from the app (Me → Transfer → Save a backup) in the workspace
 * as learn-backup.json; the server keeps it up to date, and the app takes the
 * changes back when you import the file. See mcp/README.md.
 */
import 'fake-indexeddb/auto';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { mcpServer } from './protocol';
import { openWorkspace } from './workspace';

function option(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index > 0 ? process.argv[index + 1] : undefined;
}

function expand(path: string): string {
  return resolve(path.replace(/^~(?=$|\/|\\)/, homedir()));
}

const workspace = await openWorkspace({
  folder: expand(option('workspace') ?? '~/learn-chinese'),
  // Built to mcp/dist/server.mjs, so the content is two folders up.
  content: expand(option('content') ?? resolve(import.meta.dirname, '../../public/content')),
});
// Logs go to stderr: stdout carries the protocol.
console.error(`Free Live Translator MCP: workspace ${workspace.folder}`);

const port = option('http');
if (port) {
  const LOCAL_HOSTS = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
  // One server and transport per request, bound to this computer only.
  const http = createServer((request, response) => {
    if (!request.url?.startsWith('/mcp')) {
      response.writeHead(404).end();
      return;
    }
    // Desktop MCP clients send no Origin; a web page in a browser always does.
    // Refusing those (and other Host names) keeps websites from using the server.
    const host = request.headers.host ?? '';
    if (request.headers.origin !== undefined || !LOCAL_HOSTS.has(host)) {
      response.writeHead(403).end();
      return;
    }
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => {
      void (async () => {
        const body: unknown =
          chunks.length > 0 ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : undefined;
        const server = mcpServer(workspace);
        // No session id: each request stands alone.
        const transport = new StreamableHTTPServerTransport({});
        response.on('close', () => {
          void transport.close();
          void server.close();
        });
        await server.connect(transport);
        await transport.handleRequest(request, response, body);
      })().catch((error: unknown) => {
        console.error(error);
        if (!response.headersSent) {
          response.writeHead(500).end();
        }
      });
    });
  });
  http.listen(Number(port), '127.0.0.1', () => {
    console.error(`Listening on http://127.0.0.1:${port}/mcp`);
  });
} else {
  await mcpServer(workspace).connect(new StdioServerTransport());
}
