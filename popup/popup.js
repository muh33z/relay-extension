import platform from './platform.js'

const API_URL = 'http://localhost:8000/api'

document.getElementById('pair-btn').addEventListener('click', async () => {
    const code = document.getElementById('pairing-code').value
    const nickname = document.getElementById('nickname').value || 'My Browser'

    const browser = platform.name
    const os = platform.os

    try {
        const response = await fetch(`${API_URL}/pairing/claim`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code, nickname, browser, os })
        })

        if (!response.ok) throw new Error('Invalid Code')

        const data = await response.json()

        chrome.storage.local.set({
            device_id: data.device_id,
            device_secret: data.device_secret,
            paired: true,
            username: data.username
        }, () => {
            alert(`Linked to ${data.username}`)
            window.close()
        })
    } catch (err) {
        document.getElementById('error').innerText = err.message
    }
})
