import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  webServer: {
    command: 'python3 -m http.server 8786 --bind 127.0.0.1 -d dashboard',
    url: 'http://127.0.0.1:8786',
  },
  use: { baseURL: 'http://127.0.0.1:8786', serviceWorkers: 'block' },
  projects: [375, 1280].map((width) => ({
    name: String(width),
    use: { viewport: { width, height: 812 } },
  })),
});
