"use client"

import { Heart } from "lucide-react"

import { Button } from "@/components/ui"
import { cn } from "@/lib/utils"

import { useWishlist } from "./WishlistProvider"

interface WishlistButtonProps {
  productId: number
  className?: string
  variant?: "primary" | "secondary" | "outline" | "ghost" | "destructive"
  size?: "sm" | "md" | "lg" | "icon"
  showLabel?: boolean
}

export default function WishlistButton({
  productId,
  className,
  variant = "secondary",
  size = "icon",
  showLabel = false,
}: WishlistButtonProps) {
  const { isWishlisted, isPending, toggle } = useWishlist()

  const active = isWishlisted(productId)
  const pending = isPending(productId)

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      disabled={pending}
      aria-pressed={active}
      aria-label={active ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"}
      className={cn(className, active && "text-danger")}
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void toggle(productId)
      }}
    >
      <Heart
        className={cn(
          "h-4 w-4",
          active && "fill-current text-danger"
        )}
      />

      {showLabel && (
        <span>{active ? "در علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی"}</span>
      )}
    </Button>
  )
}
