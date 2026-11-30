import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir:'./tests/e2e', timeout:600000, workers:1,
  expect:{timeout:90000},
  use:{baseURL:'http://127.0.0.1:3011',channel:'chrome',headless:true,actionTimeout:90000,navigationTimeout:120000,screenshot:'only-on-failure',trace:'retain-on-failure'},
  webServer:[
    {command:'node tests/start-web.mjs',url:'http://127.0.0.1:3011/api/status',timeout:360000,reuseExistingServer:false,stdout:'pipe'},
    {command:'node tests/start-mobile.mjs',url:'http://127.0.0.1:8085/status',timeout:360000,reuseExistingServer:false,stdout:'pipe'},
  ],
});
