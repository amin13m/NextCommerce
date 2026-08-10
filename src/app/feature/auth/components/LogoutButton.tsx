"use client"


import {
    Button
} from "@/app/components/ui"


import {
    UserLogout
} from "../actions/logout"



export default function LogoutButton() {


    return (
        <form
            action={UserLogout}
        >

            <Button variant="destructive" >
                خروج
            </Button>


        </form>
    )

}