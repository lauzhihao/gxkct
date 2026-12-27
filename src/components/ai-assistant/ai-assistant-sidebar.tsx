"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import {
  Check,
  KeyRound,
  Loader2,
  MessageSquare,
  PanelLeftClose,
  Plus,
  Settings,
  Trash2,
  Workflow,
} from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/components/ui/avatar"
import { Button } from "@/shared/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu"
import { cn } from "@/shared/utils/utils"
import {
  COLOR_THEMES,
  COLOR_THEME_CHANGE_EVENT,
  DEFAULT_COLOR_THEME,
  loadStoredColorTheme,
  persistAndApplyColorTheme,
  type ColorThemeKey,
} from "@/shared/utils/color-theme"
import type { CanvasLayoutMode } from "../flow/utils/canvas-layout"
import type { ChatSessionMeta } from "./session-utils"
import { McpConfigDialog } from "./mcp-config-dialog"

export interface AiAssistantSidebarProps {
  logoSrc: string
  isExpanded: boolean
  onExpandedChange: (expanded: boolean) => void
  activeSessionId: string
  sessions: ChatSessionMeta[]
  isGenerating: boolean
  onNewSession: () => void
  onStartCourseDesign: () => void
  onSelectSession: (sessionId: string) => void
  onDeleteSession: (sessionId: string) => void
  onClearAllSessions: () => void
  userName: string
  userAvatar?: string | null
  layoutMode: CanvasLayoutMode
  onLayoutModeChange: (mode: CanvasLayoutMode) => void
}

const COLOR_THEME_ENTRIES = Object.entries(COLOR_THEMES) as Array<
  [ColorThemeKey, (typeof COLOR_THEMES)[ColorThemeKey]]
>

const LAYOUT_OPTIONS: Array<{ value: CanvasLayoutMode; label: string }> = [
  { value: "horizontal", label: "水平布局" },
  { value: "vertical", label: "垂直布局" },
]

export function AiAssistantSidebar({
  logoSrc,
  isExpanded,
  onExpandedChange,
  activeSessionId,
  sessions,
  isGenerating,
  onNewSession,
  onStartCourseDesign,
  onSelectSession,
  onDeleteSession,
  onClearAllSessions,
  userName,
  userAvatar,
  layoutMode,
  onLayoutModeChange,
}: AiAssistantSidebarProps) {
  const [currentTheme, setCurrentTheme] = useState<ColorThemeKey>(DEFAULT_COLOR_THEME)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [clearDialogOpen, setClearDialogOpen] = useState(false)
  const [mcpDialogOpen, setMcpDialogOpen] = useState(false)
  const [isMobileViewport, setIsMobileViewport] = useState(false)

  useEffect(() => {
    let cancelled = false
    const syncTheme = async () => {
      const savedTheme = await loadStoredColorTheme()
      if (!cancelled) {
        setCurrentTheme(savedTheme)
      }
    }
    void syncTheme()

    const handleThemeChange = (event: Event) => {
      const nextTheme = (event as CustomEvent<{ themeKey?: ColorThemeKey }>).detail?.themeKey
      if (nextTheme && Object.prototype.hasOwnProperty.call(COLOR_THEMES, nextTheme)) {
        setCurrentTheme(nextTheme)
      }
    }
    window.addEventListener(COLOR_THEME_CHANGE_EVENT, handleThemeChange)

    return () => {
      cancelled = true
      window.removeEventListener(COLOR_THEME_CHANGE_EVENT, handleThemeChange)
    }
  }, [])

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return
    const mediaQuery = window.matchMedia("(max-width: 639px)")
    const updateViewport = () => setIsMobileViewport(mediaQuery.matches)
    updateViewport()
    mediaQuery.addEventListener("change", updateViewport)
    return () => mediaQuery.removeEventListener("change", updateViewport)
  }, [])

  useEffect(() => {
    if (!isExpanded || !isMobileViewport || clearDialogOpen || settingsOpen || mcpDialogOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        onExpandedChange(false)
      }
    }
    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [isExpanded, isMobileViewport, clearDialogOpen, settingsOpen, mcpDialogOpen, onExpandedChange])

  const handleThemeSelect = (key: ColorThemeKey) => {
    setCurrentTheme(key)
    void persistAndApplyColorTheme(key)
  }

  const handleSelectSessionItem = (sessionId: string) => {
    onSelectSession(sessionId)
    if (typeof window !== "undefined" && window.innerWidth < 640) {
      onExpandedChange(false)
    }
  }

  const avatarFallback = userName.trim().charAt(0).toUpperCase() || "U"

  return (
    <>
      <aside
        key="ai-sidebar-aside"
        aria-label="会话侧边栏"
        role={isExpanded && isMobileViewport ? "dialog" : undefined}
        aria-modal={isExpanded && isMobileViewport ? true : undefined}
        className={cn(
          "flex flex-col shrink-0 select-none overflow-hidden border-r border-border/60 bg-muted/25 transition-[width] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
          isExpanded
            ? "w-[240px] sm:w-[236px] max-sm:absolute max-sm:inset-y-0 max-sm:left-0 max-sm:z-40 max-sm:bg-background max-sm:border-border max-sm:shadow-xl"
            : "w-12 sm:w-[52px]",
        )}
      >
        {/* Top brand bar */}
        <div
          className={cn(
            "h-[52px] shrink-0 border-b border-border/60 flex items-center",
            isExpanded ? "justify-between gap-2 px-2.5" : "justify-center px-1.5",
          )}
        >
          {isExpanded ? (
            <>
              <div className="flex items-center gap-2 min-w-0 flex-1 pl-0.5">
                <Image
                  src={logoSrc}
                  alt=""
                  aria-hidden="true"
                  width={24}
                  height={24}
                  className="object-contain shrink-0"
                  unoptimized
                />
                <span className="truncate text-sm font-semibold text-foreground">
                  课程通 AI 助理
                </span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => onExpandedChange(false)}
                aria-label="收起侧边栏"
                aria-expanded={true}
                title="收起侧边栏"
                className="shrink-0 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <PanelLeftClose aria-hidden="true" className="size-4" />
              </Button>
            </>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => onExpandedChange(true)}
              aria-label="展开侧边栏"
              aria-expanded={false}
              title="展开侧边栏"
              className="h-9 w-9 rounded-lg hover:bg-accent"
            >
              <Image
                src={logoSrc}
                alt=""
                aria-hidden="true"
                width={24}
                height={24}
                className="object-contain"
                unoptimized
              />
            </Button>
          )}
        </div>

        {/* Top controls */}
        <div
          className={cn(
            "flex flex-col gap-1.5 shrink-0",
            isExpanded ? "px-2 pt-2 pb-1.5" : "items-center px-1.5 pt-2 pb-1.5",
          )}
        >
          <Button
            type="button"
            variant="ghost"
            size={isExpanded ? "default" : "icon"}
            onClick={onNewSession}
            aria-label="新建会话"
            title="新建会话"
            className={cn(
              "rounded-lg text-foreground hover:bg-accent hover:text-foreground",
              isExpanded ? "h-9 w-full justify-start gap-2 px-2.5 font-medium" : "h-9 w-9",
            )}
          >
            <Plus aria-hidden="true" className="h-4 w-4 shrink-0" />
            {isExpanded ? <span className="truncate text-sm">新建会话</span> : null}
          </Button>

          <Button
            type="button"
            variant="ghost"
            size={isExpanded ? "default" : "icon"}
            onClick={onStartCourseDesign}
            aria-label="课程设计"
            title="课程设计"
            className={cn(
              "rounded-lg text-foreground hover:bg-accent hover:text-foreground",
              isExpanded ? "h-9 w-full justify-start gap-2 px-2.5 font-medium" : "h-9 w-9",
            )}
          >
            <Workflow aria-hidden="true" className="h-4 w-4 shrink-0" />
            {isExpanded ? <span className="truncate text-sm">课程设计</span> : null}
          </Button>
        </div>

        {/* Middle historical sessions list */}
        {isExpanded ? (
          <div className="flex flex-1 min-h-0 flex-col">
            <div className="px-3 pt-3 pb-1 text-xs font-medium text-muted-foreground">
              历史会话
            </div>
            <nav
              aria-label="历史会话"
              className="flex-1 min-h-0 overflow-y-auto px-2 py-1 space-y-0.5 overscroll-contain"
            >
              {sessions.length === 0 ? (
                <div className="px-2.5 py-3 text-xs text-muted-foreground">暂无历史会话</div>
              ) : (
                <ul className="space-y-0.5">
                  {sessions.map((session) => {
                    const isActive = session.id === activeSessionId
                    return (
                      <li
                        key={session.id}
                        className={cn(
                          "relative group flex items-center rounded-lg transition-colors",
                          isActive
                            ? "bg-primary/10 text-primary"
                            : "text-foreground/85 hover:bg-accent/70 hover:text-foreground",
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectSessionItem(session.id)}
                          aria-current={isActive ? "true" : undefined}
                          title={session.title}
                          className={cn(
                            "flex flex-1 min-w-0 items-center gap-2 rounded-lg py-1.5 pl-2.5 pr-8 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                            isActive ? "font-medium" : "font-normal",
                          )}
                        >
                          {isActive && isGenerating ? (
                            <Loader2
                              aria-hidden="true"
                              className="h-3.5 w-3.5 shrink-0 animate-spin motion-reduce:animate-none text-primary"
                            />
                          ) : session.hasCanvas ? (
                            <Workflow aria-hidden="true" className="h-3.5 w-3.5 shrink-0 opacity-80" />
                          ) : (
                            <MessageSquare aria-hidden="true" className="h-3.5 w-3.5 shrink-0 opacity-80" />
                          )}
                          <span className="truncate">{session.title}</span>
                        </button>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation()
                            onDeleteSession(session.id)
                          }}
                          aria-label={`删除会话 ${session.title}`}
                          title="删除会话"
                          className="absolute right-1 inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-background/80 hover:text-destructive focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 group-hover:opacity-100 group-focus-within:opacity-100 max-sm:opacity-70"
                        >
                          <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </nav>
          </div>
        ) : (
          <div className="flex-1 min-h-0" />
        )}

        {/* Bottom user bar */}
        <div
          className={cn(
            "mt-auto shrink-0 border-t border-border/60",
            isExpanded
              ? "flex items-center gap-2.5 px-2.5 py-2"
              : "flex flex-col items-center gap-2 p-1.5 pb-2.5",
          )}
        >
          <Avatar
            className={cn(
              "shrink-0 border border-border/60",
              isExpanded ? "h-8 w-8" : "h-7 w-7",
            )}
          >
            {userAvatar ? <AvatarImage src={userAvatar} alt={userName} /> : null}
            <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
              {avatarFallback}
            </AvatarFallback>
          </Avatar>

          {isExpanded ? (
            <span className="flex-1 min-w-0 truncate text-sm font-medium text-foreground">
              {userName}
            </span>
          ) : null}

          <DropdownMenu open={settingsOpen} onOpenChange={setSettingsOpen}>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="设置"
                title="设置"
                className="h-9 w-9 shrink-0 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <Settings aria-hidden="true" className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="w-60">
              <DropdownMenuLabel className="px-2 py-1 text-xs font-medium text-muted-foreground">
                主题色
              </DropdownMenuLabel>
              <div
                role="group"
                aria-label="主题色"
                className="grid grid-cols-6 gap-1.5 px-2 py-1.5"
              >
                {COLOR_THEME_ENTRIES.map(([key, theme]) => {
                  const isSelected = currentTheme === key
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleThemeSelect(key)}
                      aria-label={theme.name}
                      aria-pressed={isSelected}
                      title={theme.name}
                      style={{ backgroundColor: theme.primary }}
                      className={cn(
                        "flex h-7 w-7 items-center justify-center rounded-md border border-black/10 transition-transform outline-none hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none motion-reduce:hover:scale-100",
                        isSelected && "ring-2 ring-primary ring-offset-2 ring-offset-popover",
                      )}
                    >
                      {isSelected ? (
                        <Check aria-hidden="true" className="h-3.5 w-3.5 text-white drop-shadow-xs" />
                      ) : null}
                    </button>
                  )
                })}
              </div>

              <DropdownMenuSeparator />

              <DropdownMenuLabel className="px-2 py-1 text-xs font-medium text-muted-foreground">
                画布默认布局
              </DropdownMenuLabel>
              {LAYOUT_OPTIONS.map((option) => {
                const isActive = layoutMode === option.value
                return (
                  <DropdownMenuItem
                    key={option.value}
                    onSelect={() => onLayoutModeChange(option.value)}
                    className={cn(
                      "cursor-pointer",
                      isActive && "bg-primary/10 text-primary font-medium focus:bg-primary/10 focus:text-primary",
                    )}
                  >
                    <span>{option.label}</span>
                    {isActive ? <Check aria-hidden="true" className="ml-auto h-4 w-4 text-primary" /> : null}
                  </DropdownMenuItem>
                )
              })}

              <DropdownMenuSeparator />

              <DropdownMenuItem
                onSelect={() => {
                  setSettingsOpen(false)
                  setMcpDialogOpen(true)
                }}
                className="cursor-pointer"
              >
                <KeyRound aria-hidden="true" className="h-4 w-4" />
                <span>MCP 配置</span>
              </DropdownMenuItem>

              <DropdownMenuSeparator />

              <DropdownMenuItem
                variant="destructive"
                disabled={sessions.length === 0}
                onSelect={() => setClearDialogOpen(true)}
                className="cursor-pointer"
              >
                <Trash2 aria-hidden="true" className="h-4 w-4" />
                <span>清空历史会话</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      {isExpanded ? (
        <div
          key="ai-sidebar-spacer"
          aria-hidden="true"
          className="sm:hidden w-12 shrink-0"
        />
      ) : null}

      {isExpanded ? (
        <div
          key="ai-sidebar-backdrop"
          aria-hidden="true"
          onClick={() => onExpandedChange(false)}
          className="sm:hidden absolute inset-0 z-30 bg-black/20"
        />
      ) : null}

      <McpConfigDialog open={mcpDialogOpen} onOpenChange={setMcpDialogOpen} />

      <AlertDialog open={clearDialogOpen} onOpenChange={setClearDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认清空历史会话？</AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setClearDialogOpen(false)
                onClearAllSessions()
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              确认清空
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
