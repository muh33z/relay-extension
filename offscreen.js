// offscreen.js — Persistent SSE engine
// This script runs inside a headless offscreen document that Chrome keeps alive.
// It holds the EventSource connection and forwards incoming links to the
// background service worker for tab creation.

let eventSource = null
let reconnectTimeout = null
const BASE_URL = "https://relay-api-r6yh.onrender.com"

function connectStream() {
    chrome.storage.local.get(['device_secret', 'paired'], (data) => {
        if (!data.device_secret || !data.paired) {
            console.log('[Offscreen] Stream setup aborted: Extension not paired yet')
            return
        }

        // Tear down any existing connection before reconnecting
        if (eventSource) {
            eventSource.close()
            eventSource = null
        }
        if (reconnectTimeout) {
            clearTimeout(reconnectTimeout)
            reconnectTimeout = null
        }

        console.log('[Offscreen] Initiating persistent link stream channel...')
        eventSource = new EventSource(`${BASE_URL}/api/links/stream?secret=${data.device_secret}`)

        eventSource.addEventListener('new_link', (event) => {
            const link = JSON.parse(event.data)
            console.log('[Offscreen] Relay caught incoming link:', link.url)

            // Forward the full link object to the background worker for tab creation
            chrome.runtime.sendMessage({
                type: 'RELAY_INCOMING_LINK',
                link: link
            })

            // Mark the link as opened on the server
            fetch(`${BASE_URL}/api/links/${link.id}/opened`, {
                method: 'PATCH',
                headers: { 'X-Relay-Secret': data.device_secret }
            }).catch(err => console.error('[Offscreen] Failed to mark link as opened:', err))
        })

        eventSource.onerror = () => {
            console.warn('[Offscreen] Stream dropped. Reconnecting in 5s...')
            if (eventSource) {
                eventSource.close()
                eventSource = null
            }
            reconnectTimeout = setTimeout(connectStream, 5000)
        }
    })
}

// Listen for commands from the background worker or popup
chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'RELAY_START_STREAM') {
        console.log('[Offscreen] Received start stream command')
        connectStream()
    }
})

// Start the stream immediately when the offscreen document is created
connectStream()
