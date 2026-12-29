import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';

// Set before Astro reads a .env file, which could otherwise add the private folder to dist/.
process.env.CSMD_PRIVATE_DIR ??= '';
const PRIVATE_DIR = process.env.CSMD_PRIVATE_DIR;
const PROJECT_DIR = fileURLToPath(new URL('./', import.meta.url));
const IGNORED_FOLDERS = ['_backup', '.claude', '.playwright-mcp'];
const IS_CI = Boolean(process.env.CI ?? process.env.GITHUB_ACTIONS);

// The local-only photos and emails must never be part of a published build.
if (PRIVATE_DIR && IS_CI) {
  throw new Error('CSMD_PRIVATE_DIR 는 CI 에서 쓸 수 없습니다. 로컬 확인용 빌드에만 씁니다.');
}

export default defineConfig({
  site: 'https://csmd-unist.github.io',
  output: 'static',
  trailingSlash: 'always',
  outDir: PRIVATE_DIR ? './dist-private' : './dist',
  devToolbar: { enabled: false },
  build: {
    format: 'directory',
    // Inline <style> would be blocked by the CSP in BaseLayout.astro.
    inlineStylesheets: 'never',
  },
  vite: {
    build: {
      // Inline <script> and data: URIs would be blocked by the CSP.
      assetsInlineLimit: 0,
    },
    server: {
      // Absolute paths: a worktree inside .claude/ must still watch its own files.
      watch: { ignored: IGNORED_FOLDERS.map((name) => `${PROJECT_DIR}${name}/**`) },
    },
  },
});
