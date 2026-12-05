import crypto from "crypto"

export const getSessionId = () => 
    crypto.randomUUID() 


export function getSessionExpiry(days = 7){
    const now = new Date()
    now.setDate(now.getDate() + days)

    return now
}