import { getCurrentUser } from "@/app/feature/auth/auth"
import { assertModuleEnabled } from "@/app/feature/module/guard"
import ContactForm from "@/app/feature/message/components/ContactForm"

export const metadata = {
  title: "تماس با ما",
}

export default async function ContactPage() {
  await assertModuleEnabled("messages")
  const user = await getCurrentUser()

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <div className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-black text-foreground">تماس با ما</h1>
        <p className="mt-2 text-sm leading-7 text-muted-foreground">
          سؤال، پیشنهاد یا مشکل خود را از طریق فرم زیر برای تیم پشتیبانی ارسال
          کنید. پاسخ از طریق ایمیل یا در حساب کاربری شما ثبت می‌شود.
        </p>

        <div className="mt-6">
          <ContactForm
            defaults={
              user
                ? {
                    name: user.name,
                    email: user.email,
                    phone: user.phone ?? undefined,
                  }
                : undefined
            }
          />
        </div>
      </div>
    </main>
  )
}
