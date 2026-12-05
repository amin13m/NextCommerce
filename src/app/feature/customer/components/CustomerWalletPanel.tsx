"use client"

import { useActionState } from "react"

import { Button, Input } from "@/components/ui"
import {
  formatJalaliDateTime,
  formatNumber,
  formatPrice,
} from "@/lib/format"

import { adjustCustomerWalletAction } from "../actions/admin"
import type { CustomerMutationResult } from "../types"

const initialState: CustomerMutationResult = { success: false, message: "" }

export default function CustomerWalletPanel({
  userId,
  wallet,
  canAdjust,
  transactions,
}: {
  userId: number
  wallet: number
  canAdjust: boolean
  transactions: Array<{
    id: number
    amount: number
    balanceAfter: number
    reason: string
    createdAt: Date | null
    actorName: string | null
  }>
}) {
  const [state, action, pending] = useActionState(
    adjustCustomerWalletAction,
    initialState
  )

  return (
    <div className="mt-4 space-y-4">
      <div className="rounded-xl border border-border bg-muted/40 p-3">
        <p className="text-[11px] text-muted-foreground">موجودی فعلی</p>
        <p className="mt-1 text-lg font-bold text-foreground">
          {formatPrice(wallet)} تومان
        </p>
      </div>

      {canAdjust && (
        <form action={action} className="space-y-2">
          <input type="hidden" name="userId" value={userId} />

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="wallet-amount" className="text-[11px] font-semibold">
                مبلغ (تومان) — منفی برای برداشت
              </label>
              <Input
                id="wallet-amount"
                name="amount"
                type="number"
                step={1}
                required
                dir="ltr"
                placeholder="100000"
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="wallet-reason" className="text-[11px] font-semibold">
                دلیل تعدیل
              </label>
              <Input
                id="wallet-reason"
                name="reason"
                required
                maxLength={300}
                placeholder="مثلاً جبران خسارت سفارش"
                className="h-9 text-xs"
              />
            </div>
          </div>

          <Button type="submit" size="sm" loading={pending}>
            ثبت تعدیل کیف پول
          </Button>

          {state.message && (
            <p
              role="alert"
              className={`text-[11px] font-semibold ${
                state.success ? "text-success-strong" : "text-danger-strong"
              }`}
            >
              {state.message}
            </p>
          )}
        </form>
      )}

      <div>
        <h3 className="text-xs font-bold text-foreground">تاریخچه تراکنش‌ها</h3>

        {transactions.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">
            تراکنشی ثبت نشده است.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {transactions.map((entry) => (
              <li
                key={entry.id}
                className="rounded-xl border border-border p-2.5 text-[11px]"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`font-bold ${
                      entry.amount >= 0
                        ? "text-success-strong"
                        : "text-danger-strong"
                    }`}
                  >
                    {entry.amount >= 0 ? "+" : ""}
                    {formatNumber(entry.amount)} تومان
                  </span>
                  <span className="text-muted-foreground">
                    مانده: {formatPrice(entry.balanceAfter)}
                  </span>
                </div>
                <p className="mt-1 text-muted-foreground">{entry.reason}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  {entry.actorName ?? "سیستم"} —{" "}
                  {formatJalaliDateTime(entry.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
