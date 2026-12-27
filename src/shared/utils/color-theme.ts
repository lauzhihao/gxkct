import { api } from "@/lib/api"

export const COLOR_THEMES = {
  green: {
    name: "墨绿",
    primary: "#18a058",
    primaryDark: "#0c7a43",
    primaryLight: "#36ad6a",
    primaryHover: "rgba(24, 160, 88, 0.12)",
    primaryPressed: "rgba(24, 160, 88, 0.18)",
    primaryActive: "rgba(24, 160, 88, 0.1)",
    oklchPrimary: "oklch(0.621 0.153 153.2)",
  },
  vercelBlue: {
    name: "宝蓝",
    primary: "#1D5FBF",
    primaryDark: "#17509F",
    primaryLight: "#3B7FD4",
    primaryHover: "rgba(29, 95, 191, 0.10)",
    primaryPressed: "rgba(29, 95, 191, 0.16)",
    primaryActive: "rgba(29, 95, 191, 0.08)",
    oklchPrimary: "oklch(0.501 0.165 258.7)",
  },
  antBlue: {
    name: "亮蓝",
    primary: "#1890ff",
    primaryDark: "#096dd9",
    primaryLight: "#40a9ff",
    primaryHover: "rgba(24, 144, 255, 0.12)",
    primaryPressed: "rgba(24, 144, 255, 0.18)",
    primaryActive: "rgba(24, 144, 255, 0.1)",
    oklchPrimary: "oklch(0.651 0.191 252.8)",
  },
  microsoftBlue: {
    name: "钢蓝",
    primary: "#0078d4",
    primaryDark: "#005a9e",
    primaryLight: "#2b88d8",
    primaryHover: "rgba(0, 120, 212, 0.12)",
    primaryPressed: "rgba(0, 120, 212, 0.18)",
    primaryActive: "rgba(0, 120, 212, 0.1)",
    oklchPrimary: "oklch(0.568 0.167 251.3)",
  },
  tailwindBlue: {
    name: "天蓝",
    primary: "#2563eb",
    primaryDark: "#1e40af",
    primaryLight: "#3b82f6",
    primaryHover: "rgba(37, 99, 235, 0.12)",
    primaryPressed: "rgba(37, 99, 235, 0.18)",
    primaryActive: "rgba(37, 99, 235, 0.1)",
    oklchPrimary: "oklch(0.546 0.215 262.9)",
  },
  claudeOrange: {
    name: "暖橙",
    primary: "#E87C3E",
    primaryDark: "#C5621F",
    primaryLight: "#FF9B5E",
    primaryHover: "rgba(232, 124, 62, 0.12)",
    primaryPressed: "rgba(232, 124, 62, 0.18)",
    primaryActive: "rgba(232, 124, 62, 0.1)",
    oklchPrimary: "oklch(0.697 0.153 48.1)",
  },
  hermesOrange: {
    name: "赤橙",
    primary: "#F37021",
    primaryDark: "#D85A0D",
    primaryLight: "#FF9B5E",
    primaryHover: "rgba(243, 112, 33, 0.12)",
    primaryPressed: "rgba(243, 112, 33, 0.18)",
    primaryActive: "rgba(243, 112, 33, 0.1)",
    oklchPrimary: "oklch(0.692 0.181 46.2)",
  },
  appleBlue: {
    name: "湖蓝",
    primary: "#0071e3",
    primaryDark: "#0051B3",
    primaryLight: "#3A8FE8",
    primaryHover: "rgba(0, 113, 227, 0.12)",
    primaryPressed: "rgba(0, 113, 227, 0.18)",
    primaryActive: "rgba(0, 113, 227, 0.1)",
    oklchPrimary: "oklch(0.563 0.193 256.2)",
  },
  notionPurple: {
    name: "清华紫",
    primary: "#9B59B6",
    primaryDark: "#7D3C98",
    primaryLight: "#BB8FCE",
    primaryHover: "rgba(155, 89, 182, 0.12)",
    primaryPressed: "rgba(155, 89, 182, 0.18)",
    primaryActive: "rgba(155, 89, 182, 0.1)",
    oklchPrimary: "oklch(0.577 0.152 315.3)",
  },
  slackAubergine: {
    name: "茄紫",
    primary: "#611f69",
    primaryDark: "#4A1850",
    primaryLight: "#7E3B85",
    primaryHover: "rgba(97, 31, 105, 0.12)",
    primaryPressed: "rgba(97, 31, 105, 0.18)",
    primaryActive: "rgba(97, 31, 105, 0.1)",
    oklchPrimary: "oklch(0.374 0.136 323.2)",
  },
  linearPurple: {
    name: "靛紫",
    primary: "#5E6AD2",
    primaryDark: "#4854B8",
    primaryLight: "#7B85E0",
    primaryHover: "rgba(94, 106, 210, 0.12)",
    primaryPressed: "rgba(94, 106, 210, 0.18)",
    primaryActive: "rgba(94, 106, 210, 0.1)",
    oklchPrimary: "oklch(0.567 0.159 275.2)",
  },
} as const

export type ColorThemeKey = keyof typeof COLOR_THEMES

export const DEFAULT_COLOR_THEME: ColorThemeKey = "appleBlue"

export const COLOR_THEME_CHANGE_EVENT = "gxkct:color-theme-change"

function isColorThemeKey(value: string): value is ColorThemeKey {
  return Object.prototype.hasOwnProperty.call(COLOR_THEMES, value)
}

export function applyColorThemeToDom(themeKey: ColorThemeKey): void {
  if (typeof window === "undefined" || typeof document === "undefined") return

  const resolvedKey: ColorThemeKey = isColorThemeKey(themeKey) ? themeKey : DEFAULT_COLOR_THEME
  const theme = COLOR_THEMES[resolvedKey]
  const root = document.documentElement

  root.style.setProperty("--naive-primary", theme.primary)
  root.style.setProperty("--naive-primary-dark", theme.primaryDark)
  root.style.setProperty("--naive-primary-light", theme.primaryLight)
  root.style.setProperty("--naive-primary-hover", theme.primaryHover)
  root.style.setProperty("--naive-primary-pressed", theme.primaryPressed)
  root.style.setProperty("--naive-primary-active", theme.primaryActive)
  root.style.setProperty("--primary", theme.oklchPrimary)
  root.style.setProperty("--ring", theme.oklchPrimary)

  window.dispatchEvent(
    new CustomEvent<{ themeKey: ColorThemeKey }>(COLOR_THEME_CHANGE_EVENT, {
      detail: { themeKey: resolvedKey },
    }),
  )
}

export async function persistAndApplyColorTheme(themeKey: ColorThemeKey): Promise<void> {
  const resolvedKey: ColorThemeKey = isColorThemeKey(themeKey) ? themeKey : DEFAULT_COLOR_THEME
  applyColorThemeToDom(resolvedKey)
  await api.config.setTheme(resolvedKey)
}

export async function loadStoredColorTheme(): Promise<ColorThemeKey> {
  try {
    const response = await api.config.getTheme()
    const savedTheme = response.data?.colorTheme
    if (savedTheme && isColorThemeKey(savedTheme)) {
      return savedTheme
    }
  } catch (error) {
    console.error("[color-theme] 读取主题配置失败:", error)
  }
  return DEFAULT_COLOR_THEME
}
