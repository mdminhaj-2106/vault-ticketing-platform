import { defineConfig, devices } from '@playwright/test';

// Dynamically adapt to HTTPS if configured in environment variables or API URL
const useHttps =
  process.env.USE_HTTPS === 'true' ||
  process.env.HTTPS === 'true' ||
  process.env.NEXT_PUBLIC_API_URL?.startsWith('https') ||
  false;

const baseURL = useHttps ? 'https://localhost:3001' : 'http://localhost:3001';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['list']
  ],
  use: {
    baseURL,
    ignoreHTTPSErrors: true,
    trace: 'on',
    screenshot: 'on',
    video: 'on',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
      },
    },
  ],
  webServer: {
    command: useHttps
      ? 'npm run dev:https --workspace=@vault/web'
      : 'npm run dev --workspace=@vault/web',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
});
