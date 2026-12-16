import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext'

const savedTheme = localStorage.getItem('moracare_theme') || 'light'
const html = document.documentElement
html.classList.remove('light-theme', 'dark-theme')
html.classList.add(savedTheme === 'dark' ? 'dark-theme' : 'light-theme')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </AuthProvider>
  </StrictMode>,
)
