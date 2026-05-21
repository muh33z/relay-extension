// offscreen.js — Persistent SSE engine
// This script runs inside a headless offscreen document that Chrome keeps alive.
// It receives credentials from the background worker via messaging (since
// chrome.storage is not reliably available in offscreen contexts), holds the
// EventSource connection, and forwards incoming links back to the background
// worker for tab creation.

let eventSource = null
let reconnectTimeout = null
let currentConfig = null

function connectStream(config) {
    if (!config || !config.device_secret) {
        console.log('[Offscreen] Stream setup aborted: No credentials provided')
        return
    }

    // Store config for reconnection attempts
    currentConfig = config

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
    eventSource = new EventSource(`${config.base_url}/api/links/stream?secret=${config.device_secret}`)

    eventSource.addEventListener('new_link', (event) => {
        const link = JSON.parse(event.data)
        console.log('[Offscreen] Relay caught incoming link:', link.url)

        // Forward the full link object to the background worker for tab creation
        chrome.runtime.sendMessage({
            type: 'RELAY_INCOMING_LINK',
            link: link
        })

        // Mark the link as opened on the server
        fetch(`${config.base_url}/api/links/${link.id}/opened`, {
            method: 'PATCH',
            headers: { 'X-Relay-Secret': config.device_secret }
        }).catch(err => console.error('[Offscreen] Failed to mark link as opened:', err))
    })

    eventSource.onerror = () => {
        const wasConnected = eventSource.readyState === EventSource.CLOSED
        if (wasConnected) {
            console.warn('[Offscreen] Stream connection was lost. Reconnecting in 5s...')
        } else {
            console.warn('[Offscreen] Failed to reach server (is it asleep or unreachable?). Retrying in 5s...')
        }
        if (eventSource) {
            eventSource.close()
            eventSource = null
        }
        reconnectTimeout = setTimeout(() => connectStream(currentConfig), 5000)
    }
}

// Listen for commands from the background worker
chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'RELAY_START_STREAM' && message.config) {
        console.log('[Offscreen] Received start stream command with credentials')
        connectStream(message.config)
    }
})
