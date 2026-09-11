import UserProfile from "@/app/feature/auth/components/UserProfile";
import { Card } from "../../../components/ui";
import LogoutButton from "@/app/feature/auth/components/LogoutButton";



export default async function Home() {

    return (
        <>
            <UserProfile></UserProfile>
            <LogoutButton></LogoutButton>
        </>
    );
}
