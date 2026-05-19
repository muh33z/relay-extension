let eventSource = null
let reconnectTimeout = null

function connectToRelayStream() {
    chrome.storage.local.get(['device_secret', 'paired'], (data) => {
        if (!data.device_secret || !data.paired) {
            console.log('Stream setup aborted: Extension not paired yet')
            return
        }

        // cleanup any existing connection artifacts
        if (eventSource) {
            eventSource.close()
        }
        if (reconnectTimeout) {
            clearTimeout(reconnectTimeout)
        }

        console.log('Initiating persistent link stream channel...')
        eventSource = new EventSource(`http://localhost:8000/api/links/stream?secret=${data.device_secret}`)

        eventSource.addEventListener('new_link', (event) => {
            const link = JSON.parse(event.data)
            console.log('Relay caught incoming link destination:', link.url)

            chrome.tabs.create({ url: link.url })

            fetch(`http://localhost:8000/api/links/${link.id}/opened`, {
                method: 'PATCH',
                headers: { 'X-Relay-Secret': data.device_secret }
            }).catch(err => console.error('Failed to mark link as opened:', err))
        })

        eventSource.onerror = (err) => {
            console.warn('Relay stream dropped unexpectedly. Healing connection in 5s...')
            eventSource.close()
            reconnectTimeout = setTimeout(connectToRelayStream, 5000)
        }
    })
}

chrome.runtime.onStartup.addListener(connectToRelayStream)
chrome.runtime.onInstalled.addListener(connectToRelayStream)

connectToRelayStream()

