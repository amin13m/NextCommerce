import { CheckCircle2, Layers, Lock, XCircle } from "lucide-react"

import { PageHeader } from "@/components/admin/ui"

import { requirePermission } from "@/app/feature/auth/auth"
import { MODULE_MAP } from "@/app/feature/module/defaults"
import ModuleToggle from "@/app/feature/module/components/ModuleToggle"
import { getModuleStates } from "@/app/feature/module/service"
import { formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

export default async function AdminModulesPage() {
  await requirePermission("modules.manage")

  const modules = await getModuleStates()
  const enabled = modules.filter((module) => module.enabled).length

  return (
    <div className="space-y-6">
      <PageHeader
        title="ماژول‌های فروشگاه"
        description="در دسترس بودن هر بخش از پنل را کنترل کنید. غیرفعال‌سازی هیچ داده‌ای را حذف نمی‌کند."
      />

      <div className="rounded-2xl border border-primary/20 bg-primary-soft p-4 text-xs leading-6 text-primary-strong">
        <p className="flex items-start gap-2 font-semibold">
          <Lock size={15} className="mt-0.5 shrink-0" />
          این تنظیم با مجوزهای کارکنان متفاوت است: ماژول غیرفعال برای همه پنهان
          می‌شود، اما ماژول فعال تنها برای کارکنانی نمایش داده می‌شود که مجوز
          مربوطه را دارند.
        </p>
        <p className="mt-2">
          {formatNumber(enabled)} از {formatNumber(modules.length)} ماژول فعال
          است. پیش‌نیازها و وابستگی‌ها هنگام تغییر وضعیت بررسی می‌شوند.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {modules.map((module) => {
          const dependencyTitles = module.dependencies
            .map((id) => MODULE_MAP.get(id)?.title ?? id)
            .join("، ")

          return (
            <article
              key={module.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Layers size={17} className="text-primary" />
                    <h2 className="font-bold text-foreground">{module.title}</h2>
                  </div>

                  <span
                    className={`flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold ${
                      module.enabled
                        ? "bg-success-soft text-success-strong"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {module.enabled ? (
                      <CheckCircle2 size={12} />
                    ) : (
                      <XCircle size={12} />
                    )}
                    {module.enabled ? "فعال" : "غیرفعال"}
                  </span>
                </div>

                <p className="text-xs leading-6 text-muted-foreground">
                  {module.description}
                </p>

                {dependencyTitles && (
                  <p className="text-[10px] text-muted-foreground">
                    پیش‌نیاز: {dependencyTitles}
                  </p>
                )}
              </div>

              <div className="border-t border-border pt-3">
                <ModuleToggle module={module} />
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
