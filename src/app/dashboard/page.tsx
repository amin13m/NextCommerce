import { db } from "@/db";
import { cookies } from "next/headers";
import ChangePasswordForm from "@/app/feature/auth/components/ChangePasswordForm";
import { requireUser } from "../feature/auth/auth";


export default async function Dashboard() {

  let user = await requireUser()

  return (
    <main>
      <h1 className="text-2xl">Dashboard</h1>
      <div className="flex flex-col items-center bg-gray-800 rounded-2xl p-2 mb-2 ">
        <h2>user information</h2>
        <p>Email: {user.email}</p>
        <p>Name: {user.name}</p>
        <p>wallet: {user.wallet}</p>
      </div>

      <ChangePasswordForm />
    </main>
  );
}