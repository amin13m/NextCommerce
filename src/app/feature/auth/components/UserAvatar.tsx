interface Props{
	name:string
}



export default function UserAvatar({
	name
}:Props){


	return(
		<div className=" flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground text-lg font-semibold cursor-pointer ">

			{name
				.charAt(0)
				.toUpperCase()
			}

		</div>
	)

}