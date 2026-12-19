import {
  ArrowLeft,
  LayoutDashboard,
  Moon,
  Pause,
  Play,
  Settings,
  Sun,
  Zap,
} from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { Theme } from '@/hooks/useTheme'

interface AppHeaderProps {
  page: 'dashboard' | 'settings'
  connected: boolean
  paused: boolean
  onTogglePause: () => void
  theme: Theme
  onToggleTheme: () => void
}

export function AppHeader({
  page,
  connected,
  paused,
  onTogglePause,
  theme,
  onToggleTheme,
}: AppHeaderProps) {
  const status = !connected ? 'disconnected' : paused ? 'paused' : 'live'
  const statusLabel =
    status === 'live' ? 'Live' : status === 'paused' ? 'Paused' : 'Disconnected'

  return (
    <header className="sticky top-0 z-30 border-b bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/65">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 sm:px-6">
        <a
          href="/"
          className="flex min-w-0 items-center gap-2.5 font-semibold tracking-tight"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-400/15 text-amber-500 ring-1 ring-amber-400/30 dark:text-amber-400">
            <Zap className="size-4 fill-current" />
          </span>
          <span className="truncate">
            GoodWe{' '}
            <span className="hidden font-normal text-muted-foreground sm:inline">
              ESA Monitor
            </span>
          </span>
        </a>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <Badge
            variant="outline"
            className={cn(
              'gap-1.5 rounded-full px-2.5 py-0.5 font-normal',
              status === 'live' &&
                'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
              status === 'paused' &&
                'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400',
              status === 'disconnected' &&
                'border-border bg-muted/50 text-muted-foreground',
            )}
          >
            <span
              className={cn(
                'size-1.5 rounded-full',
                status === 'live' && 'animate-pulse bg-emerald-500',
                status === 'paused' && 'bg-amber-500',
                status === 'disconnected' && 'bg-muted-foreground/60',
              )}
            />
            {statusLabel}
          </Badge>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={paused ? 'default' : 'outline'}
                size="sm"
                onClick={onTogglePause}
                aria-label={paused ? 'Resume polling' : 'Pause polling'}
              >
                {paused ? (
                  <Play className="size-3.5" />
                ) : (
                  <Pause className="size-3.5" />
                )}
                <span className="hidden md:inline">
                  {paused ? 'Resume' : 'Pause'}
                </span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {paused
                ? 'Resume inverter communication'
                : 'Stop all inverter communication (e.g. while using SolarGo)'}
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={onToggleTheme}
                aria-label={
                  theme === 'dark'
                    ? 'Switch to light theme'
                    : 'Switch to dark theme'
                }
              >
                {theme === 'dark' ? (
                  <Sun className="size-4" />
                ) : (
                  <Moon className="size-4" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {theme === 'dark' ? 'Light theme' : 'Dark theme'}
            </TooltipContent>
          </Tooltip>

          {page === 'dashboard' ? (
            <Button variant="outline" size="sm" asChild>
              <a href="/settings">
                <Settings className="size-3.5" />
                <span className="hidden sm:inline">Settings</span>
              </a>
            </Button>
          ) : (
            <Button variant="outline" size="sm" asChild>
              <a href="/">
                <ArrowLeft className="size-3.5" />
                <span className="hidden sm:inline">Monitor</span>
                <LayoutDashboard className="size-3.5 sm:hidden" />
              </a>
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}
