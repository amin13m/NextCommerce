import { db } from "@/db"
import { requireAdmin } from "../feature/auth/auth"
import UploadForm from "../feature/media/components/uploadForm"


export default async function AdminPage() {

    const admin = await requireAdmin()
    const media =  await db.query.media.findMany()

    return (<>
        <h2>Admin Panel</h2>
        <UploadForm></UploadForm>
        <img src={`http://localhost:3000/`+media[0]?.url}></img>
    
    </>)

}