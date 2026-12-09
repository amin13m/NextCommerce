"use client"

import { useSyncExternalStore } from "react"
import { createPortal } from "react-dom"

const subscribe = () => () => {}
const getSnapshot = () => true
const getServerSnapshot = () => false

/**
 * Renders the small mobile dropdown at the document root so the navbar's
 * overflow-hidden width animation can never clip or resize it.
 */
export default function QuickSearchPortal({
  children,
}: {
  children: React.ReactNode
}) {
  const isClient = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  if (!isClient) return null

  return createPortal(children, document.body)
}