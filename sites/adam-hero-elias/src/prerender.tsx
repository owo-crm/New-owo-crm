// Prerender strony głównej do statycznego HTML: tekst i linki widoczne bez JavaScriptu (SEO).
import { writeFileSync } from 'node:fs'
import { renderToString } from 'react-dom/server'
import { App } from './app'

writeFileSync(process.argv[2] ?? 'dist/ssr.html', renderToString(<App />))
