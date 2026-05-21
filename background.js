// background.js — Lightweight manager
// This service worker can sleep freely. Its only jobs:
// 1. Ensure the offscreen document is running when Chrome starts
// 2. Read credentials from storage and pass them to the offscreen document
// 3. Listen for RELAY_INCOMING_LINK messages and open tabs

const BASE_URL = "https://relay-api-r6yh.onrender.com"

async function setupOffscreenDocument() {
    // Check if the offscreen document already exists
    const existingContexts = await chrome.runtime.getContexts({
        contextTypes: ['OFFSCREEN_DOCUMENT'],
        documentUrls: [chrome.runtime.getURL('offscreen.html')]
    })

    if (existingContexts.length > 0) return

    await chrome.offscreen.createDocument({
        url: 'offscreen.html',
        reasons: ['BLOBS'],
        justification: 'Maintain a persistent SSE connection to the Relay server'
    })
}

// Read credentials and tell the offscreen document to start the stream
async function startStream() {
    await setupOffscreenDocument()

    chrome.storage.local.get(['device_secret', 'paired'], (data) => {
        if (!data.device_secret || !data.paired) {
            console.log('[Background] Stream start skipped: Extension not paired yet')
            return
        }

        chrome.runtime.sendMessage({
            type: 'RELAY_START_STREAM',
            config: {
                device_secret: data.device_secret,
                base_url: BASE_URL
            }
        })
    })
}

// Boot when Chrome starts or extension is installed/updated
chrome.runtime.onStartup.addListener(startStream)
chrome.runtime.onInstalled.addListener(startStream)

// Listen for incoming links from the offscreen document
chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'RELAY_INCOMING_LINK' && message.link?.url) {
        chrome.tabs.create({ url: message.link.url })
    }

    // When the popup signals pairing is complete, start the stream
    if (message.type === 'RELAY_PAIRED') {
        startStream()
    }
})
