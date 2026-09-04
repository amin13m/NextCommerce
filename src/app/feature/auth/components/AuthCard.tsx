import {
  Card,
  CardHeader,
  CardContent,
} from "@/app/components/ui"

import { ReactNode } from "react"

interface AuthCardProps {
  title: string
  description?: string
  children: ReactNode
}

export default function AuthCard({
  title,
  description,
  children,
}: AuthCardProps) {
  return (
    <div className="flex min-h-[90vm] w-full min-w-0 items-center justify-center bg-background px-2 sm:px-6 lg:px-8 pt-6">
      <Card className="w-full min-w-0 max-w-md border-0 shadow-none sm:border sm:shadow-sm">

        <CardHeader className="space-y-3 p-0 pb-8 sm:p-6">
          <h1 className="text-2xl font-bold sm:text-3xl">
            {title}
          </h1>

          {description && (
            <p className="text-base text-muted-foreground">
              {description}
            </p>
          )}
        </CardHeader>

        <CardContent className="p-0 sm:p-6">
          {children}
        </CardContent>

      </Card>
    </div>
  )
}