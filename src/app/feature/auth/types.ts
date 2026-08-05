import { products, sessions, users } from "@/db/schema";
import { InferSelectModel } from "drizzle-orm";




export type UserType = InferSelectModel<typeof users>
export type SessionType = InferSelectModel<typeof sessions>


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