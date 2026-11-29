import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ command }) => {
  process.env.NODE_ENV = command === 'build' ? 'production' : 'development'
  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: { '/api': 'http://localhost:4000' },
    },
  }
})
