import {
	InferInsertModel,
	InferSelectModel
} from "drizzle-orm"

import {
	tags,
	productTags
} from "@/db/schema"


export type Tag =
	InferSelectModel<typeof tags>



export type NewTag =
	InferInsertModel<typeof tags>



export type ProductTag =
	InferSelectModel<typeof productTags>
