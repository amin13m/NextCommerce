import CategoryForm from "@/app/feature/category/components/CategoryForm"
import { requirePermission } from "@/app/feature/auth/auth"
import { getAdminCategoriesService } from "@/app/feature/category/service"

export const dynamic = "force-dynamic"

export default async function NewCategoryPage() {
  await requirePermission("categories.create")

  const categories = await getAdminCategoriesService()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          دسته‌بندی جدید
        </h1>

        <p className="mt-2 text-sm text-muted-foreground">
          نام، والد و تنظیمات نمایش دسته‌بندی را وارد کنید.
        </p>
      </div>

      <CategoryForm
        mode="create"
        categories={categories.map((category) => ({
          id: String(category.id),
          label: category.name,
        }))}
      />
    </div>
  )
}
