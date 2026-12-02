import Image from "next/image"

interface Props {
  name: string
  avatarUrl?: string | null
  size?: "sm" | "md" | "lg"
}

const sizeClasses = {
  sm: "h-9 w-9 text-sm",
  md: "h-12 w-12 text-lg",
  lg: "h-20 w-20 text-2xl",
}

export default function UserAvatar({
  name,
  avatarUrl,
  size = "md",
}: Props) {
  if (avatarUrl) {
    return (
      <span
        className={`relative block shrink-0 overflow-hidden rounded-full border border-border bg-muted ${sizeClasses[size]}`}
      >
        <Image
          src={avatarUrl}
          alt={name}
          fill
          sizes={size === "lg" ? "80px" : "48px"}
          className="object-cover"
        />
      </span>
    )
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground ${sizeClasses[size]}`}
    >
      {name.charAt(0).toUpperCase()}
    </div>
  )
}
