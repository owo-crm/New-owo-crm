import { createRoot } from 'react-dom/client'
import { App } from './app'

// Kontener ma już prerenderowany HTML (dla wyszukiwarek); React renderuje stronę od nowa i go zastępuje.
createRoot(document.getElementById('root')!).render(<App />)
