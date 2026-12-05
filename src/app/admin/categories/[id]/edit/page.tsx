import { notFound } from "next/navigation"

import CategoryForm from "@/app/feature/category/components/CategoryForm"
import { requirePermission } from "@/app/feature/auth/auth"
import {
  getAdminCategoriesService,
  getAdminCategoryService,
} from "@/app/feature/category/service"

export const dynamic = "force-dynamic"

export default async function EditCategoryPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("categories.update")

  const { id } = await params
  const categoryId = Number(id)

  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    notFound()
  }

  const [category, categories] = await Promise.all([
    getAdminCategoryService(categoryId),
    getAdminCategoriesService(),
  ])

  if (!category) {
    notFound()
  }

  const parentById = new Map(
    categories.map((item) => [item.id, item.parentId])
  )

  function isDescendant(candidateId: number): boolean {
    let cursor: number | null = parentById.get(candidateId) ?? null
    const visited = new Set<number>()

    while (cursor !== null && !visited.has(cursor)) {
      if (cursor === categoryId) {
        return true
      }

      visited.add(cursor)
      cursor = parentById.get(cursor) ?? null
    }

    return false
  }

  const options = categories
    .filter(
      (item) =>
        item.id !== categoryId && !isDescendant(item.id)
    )
    .map((item) => ({
      id: String(item.id),
      label: item.name,
    }))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          ویرایش دسته‌بندی
        </h1>

        <p className="mt-2 text-sm text-muted-foreground">
          {category.name}
        </p>
      </div>

      <CategoryForm
        mode="edit"
        category={category}
        categories={options}
      />
    </div>
  )
}
