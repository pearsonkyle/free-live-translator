import { defineConfig } from 'vite';

/**
 * Builds the MCP server into one Node file, mcp/dist/server.mjs. The app's
 * code uses Vite features (import.meta.glob for content), so the server is
 * bundled the same way; packages stay in node_modules.
 */
export default defineConfig({
  // The content is read from public/content where it is built, not copied.
  publicDir: false,
  build: {
    ssr: 'mcp/server.ts',
    outDir: 'mcp/dist',
    emptyOutDir: true,
    target: 'node20',
    minify: false,
    rolldownOptions: { output: { entryFileNames: 'server.mjs', format: 'es' } },
  },
});
