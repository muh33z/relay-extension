let eventSource = null

function connectToRelayStream() {
    chrome.storage.local.get(['device_secret', 'paired'], (data) => {
        if (!data.device_secret || !data.paired) return

        if (eventSource) {
            eventSource.close()
        }

        eventSource = new EventSource(`http://localhost:8000/api/links/stream?secret=${data.device_secret}`)

        eventSource.addEventListener('new_link', (event) => {
            const link = JSON.parse(event.data)

            chrome.tabs.create({ url: link.url })

            fetch(`http://localhost:8000/api/links/${link.id}/opened`, {
                method: 'PATCH',
                headers: { 'X-Relay-Secret': data.device_secret }
            })
        })

        eventSource.onerror = (err) => {
            console.error("Stream disconnected. Reconnecting in 5s...", err)
            eventSource.close()
            setTimeout(connectToRelayStream, 5000)
        }
    })
}

chrome.runtime.onStartup.addListener(connectToRelayStream)
chrome.runtime.onInstalled.addListener(connectToRelayStream)
connectToRelayStream()