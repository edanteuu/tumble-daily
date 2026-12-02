const { defineConfig } = require('vite');
const react = require('@vitejs/plugin-react').default;
const tailwind = require('@tailwindcss/vite').default;
const { devvit } = require('@devvit/start/vite');

module.exports = defineConfig({
  plugins: [react(), tailwind(), devvit()],
});
