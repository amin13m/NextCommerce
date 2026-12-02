"use client"

import { useSyncExternalStore } from "react"
import { Moon, Sun } from "lucide-react"

const iconButton =
  "rounded-xl p-2.5 text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"

function subscribe(callback: () => void) {
  const observer = new MutationObserver(callback)

  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  })

  return () => observer.disconnect()
}

function getSnapshot() {
  return document.documentElement.classList.contains("dark")
}

function getServerSnapshot() {
  return false
}

export default function ThemeToggle() {
  const dark = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  )

  function toggleTheme() {
    document.documentElement.classList.toggle("dark")
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="تغییر تم"
      aria-pressed={dark}
      className={iconButton}
    >
      {dark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  )
}