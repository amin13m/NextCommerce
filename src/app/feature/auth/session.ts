import crypto from "crypto"

export const getSessionId = () => 
    crypto.randomUUID() 


export function getSessionExpiry(){
    const now = new Date()
    //7 days
    now.setDate(now.getDate() + 7)

    return now
}