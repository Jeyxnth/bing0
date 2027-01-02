import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { SharedPage } from './SharedPage'
import { APP_NAME } from './lib/card'

document.title = APP_NAME

// Shared links are /s/{shareId}. Everything else is the owner's app.
const onShared = window.location.pathname.startsWith('/s/')
// An ID with anything but its own characters fails validation on the page and shows the invalid-link state.
const shareId = /^\/s\/([^/]*)\/?$/.exec(window.location.pathname)?.[1] ?? ''

if (onShared) {
  // Keep shared cards out of search results, and the link out of Referer headers.
  for (const [name, content] of [
    ['robots', 'noindex, nofollow'],
    ['referrer', 'no-referrer'],
  ]) {
    const meta = document.createElement('meta')
    meta.name = name!
    meta.content = content!
    document.head.append(meta)
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>{onShared ? <SharedPage shareId={shareId} /> : <App />}</StrictMode>,
)
