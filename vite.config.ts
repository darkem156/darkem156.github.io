import { defineConfig, loadEnv } from 'vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'

export default defineConfig(({ mode }) => {
  const { PORTFOLIO_TUNNEL_HOST, PORTFOLIO_AI_PROXY } = loadEnv(mode, process.cwd(), 'PORTFOLIO_')
  const proxy = PORTFOLIO_AI_PROXY ? { '/api/portfolio-ai': PORTFOLIO_AI_PROXY } : undefined

  return {
    worker: { format: 'es' },
    plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
    server: { allowedHosts: PORTFOLIO_TUNNEL_HOST ? [PORTFOLIO_TUNNEL_HOST] : [], proxy },
    preview: { proxy },
  }
})
