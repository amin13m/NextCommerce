"use client"

import { Check, Copy } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui"

export default function CopyCouponCode({
  code,
  className,
}: {
  code: string
  className?: string
}) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={className}
      onClick={copy}
      aria-label={`کپی کد ${code}`}
      title="کپی کد"
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
      <span className="sr-only">{copied ? "کپی شد" : "کپی"}</span>
    </Button>
  )
}
