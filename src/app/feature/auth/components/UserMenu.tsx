import Link from "next/link"
import { getCurrentUser } from "../auth"
import UserAvatar from "./UserAvatar"


export default async function UserMenu(){
	const user=await getCurrentUser()

	if(!user){
		return(
			<div className="flex gap-3">
				<Link href="/login">
					ورود
				</Link>
				<Link href="/register">
					ثبت نام
				</Link>
			</div>
		)
	}

	return(
		<div className="flex items-center gap-3">
			<div>
				<p className="text-sm font-medium">
					{user.name}
				</p>
				<p className="text-xs text-gray-500">
					{user.role}
				</p>
			</div>
			<Link href="/profile">
                <UserAvatar name={user.name} avatarUrl={user.avatarUrl}/>
            </Link>
		</div>
	)
}