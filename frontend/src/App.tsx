import { AppHeader } from '@/components/AppHeader'
import { useMonitor } from '@/hooks/useMonitor'
import { useTheme } from '@/hooks/useTheme'
import { Dashboard } from '@/pages/Dashboard'
import { Settings } from '@/pages/Settings'

export default function App() {
  const { readings, connected, paused, togglePause } = useMonitor()
  const { theme, toggleTheme } = useTheme()
  const isSettings = window.location.pathname.startsWith('/settings')

  return (
    <div className="min-h-svh bg-background text-foreground">
      <AppHeader
        page={isSettings ? 'settings' : 'dashboard'}
        connected={connected}
        paused={paused}
        onTogglePause={togglePause}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
      {isSettings ? (
        <Settings paused={paused} />
      ) : (
        <Dashboard readings={readings} connected={connected} paused={paused} />
      )}
    </div>
  )
}
