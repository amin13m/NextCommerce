import Link from "next/link"

import {
  Plus,
  Tags,
} from "lucide-react"

import { Button } from "@/components/ui"

import { EmptyState, PageHeader } from "@/components/admin/ui"
import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import DeleteCategoryButton from "@/app/feature/category/components/DeleteCategoryButton"

import { getAdminCategoriesService } from "@/app/feature/category/service"
import type { AdminCategoryItem } from "@/app/feature/category/types"
import { formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

interface OrderedCategory extends AdminCategoryItem {
  depth: number
  hasChildren: boolean
}

function orderCategories(
  categories: AdminCategoryItem[]
): OrderedCategory[] {
  const ids = new Set(categories.map((category) => category.id))
  const children = new Map<number | null, AdminCategoryItem[]>()

  for (const category of categories) {
    const key =
      category.parentId !== null && ids.has(category.parentId)
        ? category.parentId
        : null

    const list = children.get(key) ?? []
    list.push(category)
    children.set(key, list)
  }

  const ordered: OrderedCategory[] = []
  const visited = new Set<number>()

  function walk(parentId: number | null, depth: number) {
    const list = children.get(parentId) ?? []

    for (const category of list) {
      if (visited.has(category.id)) {
        continue
      }

      visited.add(category.id)

      const nested = children.get(category.id) ?? []

      ordered.push({
        ...category,
        depth,
        hasChildren: nested.length > 0,
      })

      walk(category.id, depth + 1)
    }
  }

  walk(null, 0)

  /* Catch any item that was not reachable through a valid parent chain. */
  for (const category of categories) {
    if (!visited.has(category.id)) {
      ordered.push({
        ...category,
        depth: 0,
        hasChildren: false,
      })
    }
  }

  return ordered
}

export default async function AdminCategoriesPage() {
  const user = await requirePermission("categories.view")
  const canCreate = hasPermission(user, "categories.create")
  const canUpdate = hasPermission(user, "categories.update")
  const canDelete = hasPermission(user, "categories.delete")

  const categories = await getAdminCategoriesService()
  const ordered = orderCategories(categories)

  const activeCount = categories.filter(
    (category) => category.isActive
  ).length

  return (
    <div className="space-y-6">
      <PageHeader
        title="دسته‌بندی‌ها"
        description={`${formatNumber(categories.length)} دسته‌بندی — ${formatNumber(
          activeCount
        )} فعال`}
        actions={
          canCreate ? (
            <Button asChild>
              <Link href="/admin/categories/new">
                <Plus size={16} />
                دسته‌بندی جدید
              </Link>
            </Button>
          ) : null
        }
      />

      {ordered.length === 0 ? (
        <EmptyState
          icon={<Tags size={24} />}
          title="دسته‌بندی‌ای وجود ندارد"
          description="برای سازمان‌دهی محصولات، اولین دسته‌بندی را ایجاد کنید."
          action={
            canCreate ? (
              <Button asChild>
                <Link href="/admin/categories/new">ایجاد دسته‌بندی</Link>
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-right">
              <thead>
                <tr className="bg-muted/70 text-xs text-muted-foreground">
                  <th className="px-5 py-4 font-semibold">نام</th>
                  <th className="px-5 py-4 font-semibold">والد</th>
                  <th className="px-5 py-4 font-semibold">محصولات</th>
                  <th className="px-5 py-4 font-semibold">ترتیب</th>
                  <th className="px-5 py-4 font-semibold">وضعیت</th>
                  <th className="px-5 py-4 font-semibold">عملیات</th>
                </tr>
              </thead>

              <tbody>
                {ordered.map((category) => (
                  <tr
                    key={category.id}
                    className="border-t border-border text-xs transition-colors hover:bg-muted/50"
                  >
                    <td className="px-5 py-4">
                      <div
                        style={{ paddingRight: category.depth * 18 }}
                        className="flex items-center gap-2"
                      >
                        {category.depth > 0 && (
                          <span className="text-muted-foreground">—</span>
                        )}

                        <Link
                          href={`/admin/categories/${category.id}/edit`}
                          className="font-semibold text-primary hover:text-primary-hover"
                        >
                          {category.name}
                        </Link>

                        <span className="font-mono text-[10px] text-muted-foreground">
                          {category.slug}
                        </span>
                      </div>
                    </td>

                    <td className="px-5 py-4 text-muted-foreground">
                      {category.parentName ?? "—"}
                    </td>

                    <td className="px-5 py-4 text-foreground">
                      {formatNumber(category.productCount)}
                    </td>

                    <td className="px-5 py-4 text-muted-foreground">
                      {formatNumber(category.sortOrder)}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-lg px-2.5 py-1.5 font-semibold ${
                          category.isActive
                            ? "bg-success-soft text-success-strong"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {category.isActive ? "فعال" : "غیرفعال"}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-start gap-2">
                        {canUpdate && (
                          <Link
                            href={`/admin/categories/${category.id}/edit`}
                            className="rounded-lg py-1 text-xs font-bold text-primary hover:text-primary-hover"
                          >
                            ویرایش
                          </Link>
                        )}

                        {canDelete && (
                          <DeleteCategoryButton
                            id={category.id}
                            name={category.name}
                            disabled={category.hasChildren}
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
