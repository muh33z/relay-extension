const API_URL = 'http://localhost:8000/api'

setInterval(async () => {
    const data = await chrome.storage.local.get(['device_secret'])
    if (!data.device_secret) return

    fetch(`${API_URL}/devices/me/heartbeat`, {
        method: 'PATCH',
        headers: { 'X-Relay-Secret': data.device_secret }
    })
}, 100000)

async function checkForLinks() {
    const data = await chrome.storage.local.get(['device_secret'])
    if (!data.device_secret) return

    try {
        const response = await fetch(`${API_URL}/links/pending`, {
            headers: { 'X-Relay-Secret': data.device_secret }
        })
        const links = await response.json()

        for (const link of links) {
            chrome.tabs.create({ url: link.url })

            fetch(`${API_URL}/links/${link.id}/opened`, {
                method: 'PATCH',
                headers: { 'X-Relay-Secret': data.device_secret }
            })
        }
    } catch (err) {
        console.error('Relay Poll Error:', err)
    }
}

setInterval(checkForLinks, 5000)