import z from "zod";


export const createUserSchema = z.object({
    name : z.string().min(3).max(20),
    email :z.email(),
    password: z.string().min(4),
    wallet: z.coerce.number().positive().optional().default(0)
})


export const uppdateUserSchema = z.object({
    wallet : z.coerce.number().positive().min(0)
})

