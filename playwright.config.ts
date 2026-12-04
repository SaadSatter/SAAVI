import { defineConfig } from "@playwright/test";

const url = process.env.STUDIO_BROWSER_URL ?? "http://127.0.0.1:4180";

export default defineConfig({
  testDir:"tests/browser",
  fullyParallel:false,
  workers:1,
  timeout:60_000,
  expect:{timeout:10_000},
  use:{
    baseURL:url,
    viewport:{width:1440,height:1000},
    colorScheme:"dark",
    reducedMotion:"reduce",
    channel:process.env.STUDIO_BROWSER_CHANNEL,
    trace:"retain-on-failure",
  },
  webServer:process.env.STUDIO_BROWSER_URL ? undefined : {
    command:"npm run dev -- --hostname 127.0.0.1 --port 4180",
    url, reuseExistingServer:true, timeout:60_000, env:{NEXT_TELEMETRY_DISABLED:"1"},
  },
});
