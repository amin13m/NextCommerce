"use client"
import { uploadAction } from '../actions/upload'

export default function UploadForm() {
    return (
        <div>
            <form action={uploadAction}>
                <input name='image' type="file" accept="image/*" />
                <button>upload file</button>
            </form>
            
        </div>
    )
}
