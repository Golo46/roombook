import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/browser',
  use: { baseURL: 'http://localhost:5173' },
  projects: [
    { name: 'Desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'Tablet', use: { ...devices['iPad (gen 7)'], browserName: 'chromium' } },
    { name: 'Firefox', testMatch: '**/workflows.spec.ts', use: { ...devices['Desktop Firefox'] } },
    { name: 'WebKit', testMatch: '**/workflows.spec.ts', use: { ...devices['Desktop Safari'] } },
  ],
});
