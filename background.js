// background.js — Lightweight manager
// This service worker can sleep freely. Its only jobs:
// 1. Ensure the offscreen document is running when Chrome starts
// 2. Listen for RELAY_INCOMING_LINK messages and open tabs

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

// Boot the offscreen document when Chrome starts or extension is installed/updated
chrome.runtime.onStartup.addListener(setupOffscreenDocument)
chrome.runtime.onInstalled.addListener(setupOffscreenDocument)

// Listen for incoming links from the offscreen document
chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'RELAY_INCOMING_LINK' && message.link?.url) {
        chrome.tabs.create({ url: message.link.url })
    }
})
