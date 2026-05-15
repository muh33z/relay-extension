const API_URL = 'http://localhost:8000/api'

chrome.runtime.onInstalled.addListener(() => {
    console.log("Relay Engine Initialized.")

    chrome.alarms.create('heartbeat', { periodInMinutes: 1 })

    chrome.alarms.create('poll_links', { periodInMinutes: 0.1 })
})

chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === 'heartbeat') {
        sendHeartbeat()
    } else if (alarm.name === 'poll_links') {
        checkForLinks()
    }
})

async function sendHeartbeat() {
    const data = await chrome.storage.local.get(['device_secret', 'paired'])
    if (!data.device_secret || !data.paired) {
        console.log("Heartbeat skipped: Device not paired yet.")
        return
    }

    try {
        const response = await fetch(`${API_URL}/devices/me/heartbeat`, {
            method: 'PATCH',
            headers: {
                'X-Relay-Secret': data.device_secret,
                'Content-Type': 'application/json'
            }
        })

        if (response.status === 401) {
            console.warn("Device secret invalid. Unpairing.")
            chrome.storage.local.clear()
        } else {
            console.log("Heartbeat sent successfully")
        }
    } catch (err) {
        console.error("Heartbeat failed to reach server:", err)
    }
}

async function checkForLinks() {
    const data = await chrome.storage.local.get(['device_secret', 'paired'])
    if (!data.device_secret || !data.paired) return

    try {
        const response = await fetch(`${API_URL}/links/pending`, {
            headers: { 'X-Relay-Secret': data.device_secret }
        })

        if (!response.ok) return

        const links = await response.json()

        for (const link of links) {
            chrome.tabs.create({ url: link.url })

            fetch(`${API_URL}/links/${link.id}/opened`, {
                method: 'PATCH',
                headers: { 'X-Relay-Secret': data.device_secret }
            })
        }
    } catch (err) {
        console.error("Link poll failed", err)
    }
}