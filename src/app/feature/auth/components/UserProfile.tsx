import {
	requireUser
} from "../auth"


import {
	Card,
	CardHeader,
	CardContent,
	Badge
} from "@/components/ui"


import UserAvatar from "./UserAvatar"




export default async function UserProfile() {

	const user =
		await requireUser()



	return (
		<Card className="max-w-xl">

			<CardHeader>

				<div className="flex items-center gap-4">

					<UserAvatar
						name={user.name}
						avatarUrl={user.avatarUrl}
					/>


					<div className="space-y-1">

						<h2 className="text-xl font-semibold">
							{user.name}
						</h2>


						<p className="text-sm text-muted-foreground">
							{user.email}
						</p>

					</div>

				</div>

			</CardHeader>



			<CardContent>

				<div className="space-y-4">


					<div className="flex items-center justify-between">

						<span className="text-sm text-muted-foreground">
							Role
						</span>


						<Badge
							variant="primary"
						>
							{user.role}
						</Badge>

					</div>



					<div className="flex items-center justify-between">

						<span className="text-sm text-muted-foreground">
							Wallet
						</span>


						<span className="font-semibold">
							{user.wallet}
						</span>

					</div>


				</div>

			</CardContent>


		</Card>
	)
}