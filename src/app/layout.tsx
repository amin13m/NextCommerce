import type { Metadata } from "next"

import "@fontsource/vazirmatn/400.css"
import "@fontsource/vazirmatn/500.css"
import "@fontsource/vazirmatn/600.css"
import "@fontsource/vazirmatn/700.css"

import "./globals.css"

import { Navbar } from "@/components/layouts"
import ConditionalNavbar from "@/components/layouts/ConditionalNavbar"

export const metadata: Metadata = {
  title: "Next Commerce",
  description: "فروشگاه اینترنتی",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="fa" dir="rtl" className="h-full">
      <body className="m-0 flex min-h-full flex-col font-sans">
        <ConditionalNavbar>
          <Navbar />
        </ConditionalNavbar>

        <div className="min-h-0 flex-1">
          {children}
        </div>
      </body>
    </html>
  )
}