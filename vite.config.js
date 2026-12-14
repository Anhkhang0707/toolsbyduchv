import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { defineConfig } from 'vite'

const isSingleFile = process.env.SINGLE_FILE === 'true'

export default defineConfig({
  base: isSingleFile ? './' : '/',
  plugins: isSingleFile
    ? [react(), tailwindcss(), viteSingleFile()]
    : [react(), tailwindcss()],
})
