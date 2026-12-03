import {
  countAddressesRepository,
  createAddressRepository,
  deleteAddressRepository,
  findProfileByEmailRepository,
  getAddressRepository,
  getAddressesRepository,
  getAvatarMediaRepository,
  getProfileRepository,
  setAvatarMediaRepository,
  setDefaultAddressRepository,
  updateAddressRepository,
  updateProfileRepository,
} from "./repository"
import { deleteStandaloneMedia, uploadMedia } from "@/app/feature/media/service"
import { addressSchema, updateProfileSchema } from "./schema"
import type { AddressData, ProfileActionState, ProfileData } from "./types"

export async function getProfile(userId: number): Promise<ProfileData | null> {
  return getProfileRepository(userId)
}

export async function getAddresses(userId: number): Promise<AddressData[]> {
  return getAddressesRepository(userId)
}

export async function getAddress(
  userId: number,
  addressId: number
): Promise<AddressData | null> {
  return getAddressRepository(userId, addressId)
}

export async function updateProfile(
  userId: number,
  input: unknown
): Promise<ProfileActionState> {
  const parsed = updateProfileSchema.safeParse(input)

  if (!parsed.success) {
    return {
      success: false,
      message: "لطفاً اطلاعات واردشده را بررسی کنید.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    }
  }

  const data = parsed.data
  const phone = data.phone?.replace(/[\s-]/g, "") || null

  const duplicate = await findProfileByEmailRepository(data.email, userId)
  if (duplicate) {
    return {
      success: false,
      message: "این ایمیل قبلاً برای حساب دیگری ثبت شده است.",
      fieldErrors: { email: ["این ایمیل قبلاً ثبت شده است."] },
    }
  }

  const updated = await updateProfileRepository(userId, {
    name: data.name,
    email: data.email,
    phone,
  })

  if (!updated) {
    return { success: false, message: "به‌روزرسانی پروفایل انجام نشد." }
  }

  return { success: true, message: "اطلاعات پروفایل با موفقیت ذخیره شد." }
}

export async function createAddress(
  userId: number,
  input: unknown
): Promise<ProfileActionState> {
  const parsed = addressSchema.safeParse(input)

  if (!parsed.success) {
    return {
      success: false,
      message: "لطفاً اطلاعات آدرس را بررسی کنید.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    }
  }

  await createAddressRepository(userId, parsed.data)

  return { success: true, message: "آدرس جدید اضافه شد." }
}

export async function updateAddress(
  userId: number,
  addressId: number,
  input: unknown
): Promise<ProfileActionState> {
  const existing = await getAddressRepository(userId, addressId)

  if (!existing) {
    return { success: false, message: "آدرس موردنظر پیدا نشد." }
  }

  const parsed = addressSchema.safeParse(input)

  if (!parsed.success) {
    return {
      success: false,
      message: "لطفاً اطلاعات آدرس را بررسی کنید.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    }
  }

  const updated = await updateAddressRepository(
    userId,
    addressId,
    parsed.data
  )

  if (!updated) {
    return { success: false, message: "ویرایش آدرس انجام نشد." }
  }

  return { success: true, message: "آدرس با موفقیت ویرایش شد." }
}

export async function deleteAddress(
  userId: number,
  addressId: number
): Promise<ProfileActionState> {
  const deleted = await deleteAddressRepository(userId, addressId)

  if (!deleted) {
    return { success: false, message: "آدرس موردنظر پیدا نشد." }
  }

  return { success: true, message: "آدرس حذف شد." }
}

export async function setDefaultAddress(
  userId: number,
  addressId: number
): Promise<ProfileActionState> {
  const updated = await setDefaultAddressRepository(userId, addressId)

  if (!updated) {
    return { success: false, message: "آدرس موردنظر پیدا نشد." }
  }

  return { success: true, message: "آدرس پیش‌فرض تغییر کرد." }
}

export async function getProfileCompletion(userId: number) {
  const [profile, addressCount] = await Promise.all([
    getProfileRepository(userId),
    countAddressesRepository(userId),
  ])

  if (!profile) {
    return { percentage: 0, missing: ["نام", "ایمیل", "شماره تماس", "آدرس"] }
  }

  const missing: string[] = []

  if (!profile.name.trim()) missing.push("نام")
  if (!profile.email.trim()) missing.push("ایمیل")
  if (!profile.phone) missing.push("شماره تماس")
  if (addressCount === 0) missing.push("آدرس")

  const total = 4
  const percentage = Math.round(((total - missing.length) / total) * 100)

  return { percentage, missing }
}

/* ==========================================================================
   COD PROFILE COMPLETENESS
   ========================================================================== */

export type CodProfileRequirement = {
  complete: boolean
  missing: string[]
  address: AddressData | null
}

/**
 * COD requires a deliverable identity: a full name, a reachable mobile number
 * and a complete delivery address. This is validated again on the server when
 * the order is placed, so it cannot be bypassed from the browser.
 */
export async function getCodProfileRequirements(
  userId: number,
  addressId?: number
): Promise<CodProfileRequirement> {
  const [profile, addresses] = await Promise.all([
    getProfileRepository(userId),
    getAddressesRepository(userId),
  ])

  const missing: string[] = []

  const fullName = profile?.name.trim() ?? ""
  if (fullName.split(/\s+/).filter(Boolean).length < 2) {
    missing.push("نام و نام خانوادگی")
  }

  const phone = (profile?.phone ?? "").replace(/[\s-]/g, "")
  if (!/^(\+98|0)?9\d{9}$/.test(phone)) {
    missing.push("شماره موبایل معتبر")
  }

  const address =
    (addressId
      ? addresses.find((item) => item.id === addressId)
      : undefined) ??
    addresses.find((item) => item.isDefault) ??
    addresses[0] ??
    null

  if (!address) {
    missing.push("آدرس تحویل")
  } else {
    if (address.city.trim().length < 2) {
      missing.push("نام شهر")
    }
    if (address.street.trim().length < 5) {
      missing.push("نشانی کامل")
    }
    if (!/^(\d{10}|\d{5}-\d{5})$/.test(address.postalCode.trim())) {
      missing.push("کد پستی معتبر")
    }
  }

  return {
    complete: missing.length === 0,
    missing,
    address,
  }
}

/* ==========================================================================
   AVATAR
   ========================================================================== */

const avatarErrors: Record<string, string> = {
  "image is required": "لطفاً یک تصویر انتخاب کنید.",
  "image is too large": "حجم تصویر نباید بیشتر از ۵ مگابایت باشد.",
  "invalid image type": "فقط تصاویر JPG، PNG یا WebP مجاز هستند.",
  "invalid input": "فایل انتخاب‌شده معتبر نیست.",
}

function avatarErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : ""
  return avatarErrors[message] ?? "بارگذاری تصویر انجام نشد. دوباره تلاش کنید."
}

/**
 * Stores the avatar as a media record and only links its id on the user row.
 * The previous file is removed after the new link is committed.
 */
export async function updateAvatar(
  userId: number,
  file: unknown
): Promise<ProfileActionState> {
  if (!(file instanceof File) || file.size === 0) {
    return { success: false, message: "لطفاً یک تصویر انتخاب کنید." }
  }

  const previous = await getAvatarMediaRepository(userId)

  let uploaded

  try {
    uploaded = await uploadMedia({ file, mediaType: "profile_image" })
  } catch (error) {
    return { success: false, message: avatarErrorMessage(error) }
  }

  try {
    await setAvatarMediaRepository(userId, uploaded.id)
  } catch {
    await deleteStandaloneMedia(uploaded.id)
    return { success: false, message: "ذخیره تصویر پروفایل انجام نشد." }
  }

  if (previous?.mediaId && previous.mediaId !== uploaded.id) {
    await deleteStandaloneMedia(previous.mediaId)
  }

  return { success: true, message: "تصویر پروفایل به‌روزرسانی شد." }
}

export async function removeAvatar(
  userId: number
): Promise<ProfileActionState> {
  const previous = await getAvatarMediaRepository(userId)

  if (!previous?.mediaId) {
    return { success: true, message: "تصویر پروفایلی برای حذف وجود ندارد." }
  }

  await setAvatarMediaRepository(userId, null)
  await deleteStandaloneMedia(previous.mediaId)

  return { success: true, message: "تصویر پروفایل حذف شد." }
}
