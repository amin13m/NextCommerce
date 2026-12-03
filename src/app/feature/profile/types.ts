export type ProfileData = {
  id: number
  name: string
  email: string
  phone: string | null
  role: "super_admin" | "admin" | "user"
  wallet: number
  isActive: boolean
  avatarMediaId?: number | null
  avatarUrl?: string | null
  createdAt: Date
}

export type AddressData = {
  id: number
  city: string
  street: string
  postalCode: string
  isDefault: boolean
}

export type ProfileActionState = {
  success: boolean
  message?: string
  fieldErrors?: Record<string, string[] | undefined>
}
