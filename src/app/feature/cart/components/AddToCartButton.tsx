"use client"

import { useState, useTransition } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Check, ShoppingCart } from "lucide-react"

import { Button } from "@/components/ui"

import { addToCartAction } from "../actions/add-to-cart"

interface AddToCartButtonProps {
  productId: number
  variantId?: number | null
  quantity?: number
  className?: string
  variant?: "primary" | "secondary" | "outline" | "ghost" | "destructive"
  size?: "sm" | "md" | "lg" | "icon"
  label?: string
  iconOnly?: boolean
  disabled?: boolean
}

export default function AddToCartButton({
  productId,
  variantId = null,
  quantity = 1,
  className,
  variant = "primary",
  size = "md",
  label = "افزودن به سبد خرید",
  iconOnly = false,
  disabled = false,
}: AddToCartButtonProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [pending, startTransition] = useTransition()
  const [added, setAdded] = useState(false)

  const handleClick = () => {
    if (pending || disabled) return

    startTransition(async () => {
      const result = await addToCartAction({
        productId,
        variantId,
        quantity,
      })

      if (result.requiresAuth) {
        router.push(`/login?next=${encodeURIComponent(pathname || "/")}`)
        return
      }

      if (!result.success) {
        if (result.message) window.alert(result.message)
        return
      }

      setAdded(true)
      router.refresh()
    })
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      loading={pending}
      disabled={disabled || pending}
      className={className}
      aria-label={iconOnly ? label : undefined}
      onClick={handleClick}
    >
      {iconOnly ? (
        added ? (
          <Check className="h-4 w-4" />
        ) : (
          <ShoppingCart className="h-4 w-4" />
        )
      ) : (
        <>
          {added ? (
            <Check className="h-4 w-4" />
          ) : (
            <ShoppingCart className="h-4 w-4" />
          )}
          {added ? "به سبد اضافه شد" : label}
        </>
      )}
    </Button>
  )
}
