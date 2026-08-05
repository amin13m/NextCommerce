"use server"

import { changePassword } from "../service"




export default async function UserchangePassword(formData : FormData) {
  let currentPassword = formData.get("currentPassword") as string
  let newPassword = formData.get("newPassword") as string
  let confirm = formData.get("confirmPassword") as string
  const res= changePassword(currentPassword , newPassword , confirm)

  console.log((await res).success , (await res).massage)
}
