import { products, sessions, users } from "@/db/schema";
import { InferSelectModel } from "drizzle-orm";




export type UserType = InferSelectModel<typeof users>
export type SessionType = InferSelectModel<typeof sessions>

/**
 * User data that is safe to pass to Client Components and RSC payloads.
 * Never include passwordHash or other authentication secrets here.
 */
export type SafeUserRole = {
  id: number
  key: string
  name: string
  isSuperAdmin: boolean
}

export type SafeUser = {
  id: number
  name: string
  email: string
  phone: string | null

  /**
   * Legacy display column. Authorization uses the RBAC fields below, never
   * this value. It is kept in sync so existing storefront UI keeps working.
   */
  role: "super_admin" | "admin" | "user"

  wallet: number
  isActive: boolean
  avatarUrl: string | null
  createdAt: Date

  /** Active database roles assigned to this account. */
  roles: SafeUserRole[]

  /** Effective permission keys. Empty when staff access is disabled. */
  permissions: string[]

  isSuperAdmin: boolean
  isStaff: boolean
  staffActive: boolean
}


export type RegisterInput={
  name:string;
  email:string;
  password:string;
}


export type LoginInput={
  email:string;
  password:string;
}


export type AuthUser={
  id:number;
  name:string;
  email:string;
  role:"super_admin"|"admin"|"user";
}



/*

export interface UserType{
    name : string,
    email : string,
    passwordHash : string
}


export interface SessionType {
    sessionId :string
    user ?: UserType
}


*/