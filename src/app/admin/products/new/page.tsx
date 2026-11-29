import { requireAdmin } from "@/app/feature/auth/auth";
import { getCategoriesService } from "@/app/feature/category/service";
import CreateProductForm from "@/app/feature/product/components/createProductForm";


export default async function NewProductPage(){
  await requireAdmin()

  const categories = await getCategoriesService()

  return(
      <CreateProductForm
        categories={categories.map((category) => ({
          id: String(category.id),
          label: category.name,
        }))}
      />
  );
}
