import { z } from "zod"

export const wishlistProductIdSchema = z.coerce.number().int().positive()
