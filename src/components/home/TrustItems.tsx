"use client"

import { useEffect, useRef, useState } from "react"
import { Truck, ShieldCheck, RotateCcw, Headphones } from "lucide-react"

const icons = [Truck, ShieldCheck, RotateCcw, Headphones]

type TrustItem = readonly [string, string]

interface Props {
  items: readonly TrustItem[]
}

export default function TrustItems({ items }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!element) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { threshold: 0.2 }
    )

    observer.observe(element)

    return () => observer.disconnect()
  }, [])

  return (
    <div ref={ref} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
      {items.map(([title, description], index) => {
        const Icon = icons[index]

        return (
          <div
            key={title}
            className={`flex items-center gap-4 rounded-2xl p-2 transition-[opacity,transform] duration-700 ease-out ${visible ? "translate-x-0 opacity-100" : "-translate-x-10 opacity-0"}`}
            style={{ transitionDelay: visible ? `${index * 120}ms` : "0ms" }}
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Icon className="h-5 w-5" />
            </div>

            <div className="min-w-0">
              <h2 className="text-sm font-semibold sm:text-base">{title}</h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground sm:text-sm">
                {description}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}