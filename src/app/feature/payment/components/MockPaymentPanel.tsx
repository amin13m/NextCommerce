"use client"

import { useActionState } from "react"
import { CreditCard, ShieldCheck } from "lucide-react"

import { Badge, Button, Card, CardContent } from "@/components/ui"
import { formatPrice } from "@/app/feature/product/utils"

import {
  submitMockPaymentAction,
  type MockPaymentState,
} from "../actions/submit-mock-payment"
import { PAYMENT_SCENARIOS, type PaymentScenario } from "../types"

const initialState: MockPaymentState = { success: false }

interface MockPaymentPanelProps {
  reference: string
  amount: number
  defaultScenario?: PaymentScenario
}

export default function MockPaymentPanel({
  reference,
  amount,
  defaultScenario = "success",
}: MockPaymentPanelProps) {
  const [state, action, pending] = useActionState(
    submitMockPaymentAction,
    initialState
  )

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="reference" value={reference} />

      <div className="space-y-3">
        <h2 className="text-sm font-bold text-foreground">
          نتیجه تراکنش را انتخاب کنید
        </h2>

        <div className="grid gap-3 sm:grid-cols-2">
          {PAYMENT_SCENARIOS.map((scenario) => (
            <label
              key={scenario.value}
              className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border bg-muted/20 p-4 text-sm transition hover:border-primary/40 has-[:checked]:border-primary has-[:checked]:bg-primary-soft/40"
            >
              <input
                type="radio"
                name="scenario"
                value={scenario.value}
                defaultChecked={scenario.value === defaultScenario}
                required
                className="mt-1 h-4 w-4 accent-primary"
              />

              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{scenario.label}</span>
                  <Badge
                    variant={
                      scenario.tone === "success"
                        ? "success"
                        : scenario.tone === "danger"
                          ? "destructive"
                          : "warning"
                    }
                  >
                    تست
                  </Badge>
                </span>

                <span className="mt-1 block text-xs text-muted-foreground">
                  {scenario.description}
                </span>
              </span>
            </label>
          ))}
        </div>
      </div>

      {state.message && (
        <p
          role="alert"
          className="rounded-xl border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger-strong"
        >
          {state.message}
        </p>
      )}

      <Card className="border-dashed">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="flex items-center gap-2 text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-success" />
            تأیید نهایی به‌صورت مستقل در سرور انجام می‌شود.
          </span>

          <span className="font-bold text-foreground">
            {formatPrice(amount)} تومان
          </span>
        </CardContent>
      </Card>

      <Button type="submit" className="w-full" loading={pending} disabled={pending}>
        <CreditCard className="h-4 w-4" />
        {pending ? "در حال ارسال به درگاه..." : "پرداخت آزمایشی"}
      </Button>
    </form>
  )
}
