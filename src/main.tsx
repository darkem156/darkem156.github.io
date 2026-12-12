import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { PortfolioProvider, LanguageProvider } from './state/usePortfolioState'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <PortfolioProvider>
        <App />
      </PortfolioProvider>
    </LanguageProvider>
  </StrictMode>,
)
