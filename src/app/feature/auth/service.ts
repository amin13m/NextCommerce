
import { createSession, createUser, deleteOtherSessions, deleteSession, findSessionWithUser, findUserByEmail, upDateUser } from "./repositoy";
import { hashPassword, verifyPassword } from "./password";
import { getSessionExpiry, getSessionId } from "./session";
import { loginUserSchema, passwordSchema, registerUserSchema } from "./schema";
import { cookies } from "next/headers";
import { clearGuestCartCookie, readGuestCartToken } from "@/app/feature/cart/guest";
import { mergeGuestCartIntoUser } from "@/app/feature/cart/service";
import { getSecuritySettings } from "@/app/feature/settings/service";
import type { SafeUser } from "./types";

const authFailureMessage = "ایمیل یا رمز عبور اشتباه است."

function sessionCookieOptions(days = 7) {
    return {
        httpOnly: true,
        secure:false ,
//        secure: process.env.NODE_ENV === "production",
        sameSite: "lax" as const,
        path: "/",
        maxAge: 60 * 60 * 24 * days
    }
}

function passwordMeetsPolicy(
    password: string,
    minimumLength: number,
    requireComplex: boolean
): string | null {
    if (password.length < minimumLength) {
        return `رمز عبور باید حداقل ${minimumLength} کاراکتر باشد.`
    }

    if (
        requireComplex &&
        !(
            /[A-Za-z\u0600-\u06FF]/.test(password) &&
            /\d/.test(password)
        )
    ) {
        return "رمز عبور باید شامل حرف و رقم باشد."
    }

    return null
}

function toSafeUser(user: {
    id: number
    name: string
    email: string
    phone: string | null
    role: "super_admin" | "admin" | "user"
    wallet: number
    isActive: boolean
    avatarUrl?: string | null
    createdAt: Date
}): SafeUser {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        wallet: user.wallet,
        isActive: user.isActive,
        avatarUrl: user.avatarUrl ?? null,
        createdAt: user.createdAt,
        roles: [],
        permissions: [],
        isSuperAdmin: false,
        isStaff: false,
        staffActive: false
    }
}


/**
 * Moves an anonymous cart onto the freshly authenticated account. Failures are
 * non-fatal: the login must still succeed and the guest cart cookie remains.
 */
async function attachGuestCart(userId: number) {
    try {
        const token = await readGuestCartToken()
        if (!token) return

        await mergeGuestCartIntoUser(userId, token)
        await clearGuestCartCookie()
    } catch {
        // Ignore merge issues; the customer can retry from the cart page.
    }
}

export async function register(input:unknown) {
    const res = registerUserSchema.safeParse(input)
    if(!res.success) return{success :false , errors: res.error.flatten()}

    const data = res.data
    const security = await getSecuritySettings()

    if (!security.allowRegistration) {
        return {
            success: false,
            massage: "ثبت‌نام کاربران جدید در حال حاضر غیرفعال است."
        }
    }

    const passwordError = passwordMeetsPolicy(
        data.password,
        security.minPasswordLength,
        security.requireComplexPassword
    )

    if (passwordError) {
        return { success: false, massage: passwordError }
    }

    const existingUser = await findUserByEmail(data.email)
    if(existingUser) return {success :false , massage : "این ایمیل قبلاً ثبت شده است."}

    const passwordHash = await hashPassword(data.password)
    const user = (await createUser({
        name :data.name,
        email:data.email,
        passwordHash
    }))[0]

    const sessionId = getSessionId()
    const expiresAt = getSessionExpiry(security.sessionDays)

    await createSession({
        sessionId,
        userId: user.id,
        expiresAt
    })

    ;(await cookies()).set("session_id", sessionId, sessionCookieOptions(security.sessionDays))

    await attachGuestCart(user.id)

    return {success :true , sessionId , user: toSafeUser(user)}
}



export async function login(input:unknown) {
    const res = loginUserSchema.safeParse(input)

    if(!res.success) return{success :false , errors: res.error.flatten()}

    const data = res.data

    const existingUser = await findUserByEmail(data.email)

    /**
     * Use one generic message for every failure mode so the form cannot be
     * used to enumerate registered email addresses.
     */
    if(!existingUser) return {success :false , massage : authFailureMessage}

    if(!existingUser.isActive) {
        return {success :false , massage : "حساب کاربری شما غیرفعال شده است. با پشتیبانی تماس بگیرید."}
    }

    const validPassword = await verifyPassword(existingUser.passwordHash, data.password)

    if(!validPassword) return {success :false , massage : authFailureMessage}

    const security = await getSecuritySettings()
    const sessionId = getSessionId()
    const expiresAt = getSessionExpiry(security.sessionDays)

    await createSession({
        sessionId,
        userId: existingUser.id,
        expiresAt
    })

    ;(await cookies()).set("session_id", sessionId, sessionCookieOptions(security.sessionDays))

    await attachGuestCart(existingUser.id)

    return {success :true , sessionId , user: toSafeUser(existingUser)}
}


export async function logout(sessionId :string) {
    await deleteSession(sessionId)

    return {success :true }
}


export async function changePassword( currentPassword :string , newPassword :string , confirm:string) {

    const sessionId = (await cookies()).get("session_id")?.value
    if(!sessionId) return {success :false , massage : "session_id not found."}
    const session = await findSessionWithUser(sessionId)
    if(!session || !session.user) return {success :false , massage : "نشست شما معتبر نیست. دوباره وارد شوید."}

    if(!session.user.isActive) {
        await deleteSession(sessionId)
        return {success :false , massage : "حساب کاربری شما غیرفعال شده است."}
    }

    const validPassword = await verifyPassword(session.user.passwordHash, currentPassword)
    if(!validPassword) return {success :false , massage : "رمز عبور فعلی اشتباه است."}

    if (newPassword !== confirm) return {success :false , massage : "رمز عبور جدید و تأیید آن یکسان نیستند."}

    const security = await getSecuritySettings()
    const passwordError = passwordMeetsPolicy(
        newPassword,
        security.minPasswordLength,
        security.requireComplexPassword
    )

    if (passwordError) {
        return { success: false, massage: passwordError }
    }

    const res = passwordSchema.safeParse(newPassword)
    if(!res.success) return{success :false , errors: res.error.flatten()}

    const newPasswordHash = await hashPassword(res.data)
    if(!newPasswordHash) return {success :false , massage : "تغییر رمز عبور انجام نشد."}

    const newUserInfo = await upDateUser({id: session.user.id, passwordHash: newPasswordHash})
    if(!newUserInfo || newUserInfo.length === 0) return {success :false , massage : "کاربر پیدا نشد."}

    /**
     * Keep the current session and revoke every other session for this user.
     */
    await deleteOtherSessions(session.user.id, sessionId)

    return {success :true , massage : "رمز عبور با موفقیت تغییر کرد." }
}