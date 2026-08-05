import z, { email } from "zod";



export const registerUserSchema = z.object({
    name : z.string().min(3).max(40),
    email: z.email().max(100).trim().lowercase(),
    password : z.string().min(6).max(40)
})

export const loginUserSchema = z.object({
    email: z.email().max(100).trim().lowercase(),
    password : z.string().min(6).max(40)
})

export const passwordSchema = z.string().min(6).max(40)
