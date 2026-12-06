import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { Toaster } from 'react-hot-toast'
import './index.css'
import App from './App.tsx'
import { store } from './store/store'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <App />
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          success: {
            style: { background: '#314b39', color: '#fff' },
          },
          error: {
            style: { background: '#7f1d1d', color: '#fff' },
          },
        }}
      />
    </Provider>
  </StrictMode>,
)
