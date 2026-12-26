import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Local hosting: listen on all network interfaces so a phone on the same
  // Wi-Fi can open the app at http://<your-computer-ip>:5173
  server: { host: true, port: 5173, strictPort: false },
  preview: { host: true, port: 4173, strictPort: false },
})
