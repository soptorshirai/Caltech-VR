import { defineConfig } from 'vite'

export default defineConfig({
  // Relative paths, so a build also works in a subfolder (e.g. GitHub Pages).
  base: './',
  server: {
    // `adb reverse` connects to 127.0.0.1. On Windows, Vite's default can
    // listen on IPv6 only, which would make the headset connection fail.
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
})
