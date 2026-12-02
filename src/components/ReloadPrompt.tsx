import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

export default function ReloadPrompt() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  useEffect(() => {
    if (!offlineReady) return
    const id = setTimeout(() => setOfflineReady(false), 4000)
    return () => clearTimeout(id)
  }, [offlineReady, setOfflineReady])

  if (needRefresh) {
    return (
      <div className="toast" role="status">
        <span>New version available.</span>
        <button onClick={() => updateServiceWorker(true)}>Reload</button>
        <button onClick={() => setNeedRefresh(false)}>Later</button>
      </div>
    )
  }
  if (offlineReady) {
    return (
      <div className="toast" role="status">
        App ready to work offline.
      </div>
    )
  }
  return null
}
