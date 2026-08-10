"use client"
import React, { useEffect, useState } from 'react'
import UserchangePassword from '../actions/changePassword'



export default function ChangePasswordForm() {

    return (
        <div className='flex flex-col gap-4 items-center bg-gray-800 rounded-2xl p-2 mb-2 '>

            <h2 className='text-2xl'>Change Password</h2>

            <form className='flex flex-col gap-2 w-sm ' action={UserchangePassword}>
                <div className='flex flex-col gap-1 items-center'>
                    <label htmlFor="currentPassword">Current Password</label>
                    <input className='rounded' type="password" id="currentPassword" name='currentPassword'/>
                </div>
                <div className='flex flex-col gap-1 items-center'>
                    <label htmlFor="newPassword">New Password</label>
                    <input className='rounded' type="password" id="newPassword" name='newPassword'/>
                </div>
                <div className='flex flex-col gap-1 items-center '>
                    <label htmlFor="confirmPassword">Confirm Password</label>
                    <input className='rounded' type="password" id="confirmPassword" name='confirmPassword'/>
                </div>
                <button className='bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded' type="submit">Change Password</button>
            </form>
        </div>
    )
}
