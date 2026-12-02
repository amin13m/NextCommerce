import { orders, reviews, users } from "@/db/schema"
import { InferSelectModel } from "drizzle-orm"
import { redirect } from "next/navigation"

type User = InferSelectModel<typeof users>
type Order = InferSelectModel<typeof orders>
type Review = InferSelectModel<typeof reviews>
export default function forbidden(): never {
    redirect("/")
}


export function canManageProducts(user:User) {
    return ["admin","super_admin"].includes(user.role) ? true:
    forbidden()
}

export function canViewOrder(user:User, order:Order) {
    return user.id === order.userId ? true:
    forbidden()
}


export function canEditReview(user:User, review:Review){
    return user.id===review.userId ? true:
    forbidden()
}


export function canDeleteReview(user :User,review :Review){
    return user.id===review.userId ? true:
    forbidden()
}





/*

import type { InferSelectModel } from "drizzle-orm";
import { users } from "@/db/schema";

type User = InferSelectModel<typeof users>;

*/

