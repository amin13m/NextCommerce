"use client"

import { useActionState } from "react"

import UserchangePassword, {
	type PasswordChangeState,
} from "../actions/changePassword"

const initialState: PasswordChangeState = {
	success: false
}

export default function ChangePasswordForm() {
	const [state, action, isPending] = useActionState(
		UserchangePassword,
		initialState
	)

	return (
		<div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:p-6">
			<div>
				<h2 className="text-xl font-bold">تغییر رمز عبور</h2>
				<p className="mt-1 text-sm text-muted-foreground">
					پس از تغییر رمز، سایر نشست‌های فعال شما بسته می‌شوند.
				</p>
			</div>

			<form className="flex w-full flex-col gap-4" action={action}>
				<div className="flex flex-col gap-2">
					<label htmlFor="currentPassword">رمز عبور فعلی</label>
					<input
						className="h-11 rounded-xl border border-border-strong bg-card px-4 outline-none focus:border-primary"
						type="password"
						id="currentPassword"
						name="currentPassword"
						autoComplete="current-password"
						required
					/>
				</div>

				<div className="flex flex-col gap-2">
					<label htmlFor="newPassword">رمز عبور جدید</label>
					<input
						className="h-11 rounded-xl border border-border-strong bg-card px-4 outline-none focus:border-primary"
						type="password"
						id="newPassword"
						name="newPassword"
						autoComplete="new-password"
						minLength={6}
						required
					/>
				</div>

				<div className="flex flex-col gap-2">
					<label htmlFor="confirmPassword">تکرار رمز عبور جدید</label>
					<input
						className="h-11 rounded-xl border border-border-strong bg-card px-4 outline-none focus:border-primary"
						type="password"
						id="confirmPassword"
						name="confirmPassword"
						autoComplete="new-password"
						minLength={6}
						required
					/>
				</div>

				{state.message && (
					<p
						role={state.success ? "status" : "alert"}
						className={
							state.success
								? "rounded-xl border border-success/20 bg-success-soft px-3 py-2 text-sm text-success-strong"
								: "rounded-xl border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger-strong"
						}
					>
						{state.message}
					</p>
				)}

				<button
					className="h-11 rounded-xl bg-primary px-4 font-medium text-primary-foreground disabled:opacity-60"
					type="submit"
					disabled={isPending}
				>
					{isPending ? "در حال ذخیره..." : "تغییر رمز عبور"}
				</button>
			</form>
		</div>
	)
}
