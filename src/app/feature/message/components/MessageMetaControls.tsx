"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { Button, Select } from "@/components/ui"

import { updateMessageMetaAction } from "../actions/admin"
import type { MessageStatus } from "../types"

const STATUS_LABELS: Record<MessageStatus, string> = {
  new: "جدید",
  open: "در حال بررسی",
  replied: "پاسخ داده‌شده",
  closed: "بسته",
}

export default function MessageMetaControls({
  id,
  status,
  assignedTo,
  assignees,
}: {
  id: number
  status: MessageStatus
  assignedTo: number | null
  assignees: Array<{ id: number; name: string }>
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [nextStatus, setNextStatus] = useState<MessageStatus>(status)
  const [nextAssignee, setNextAssignee] = useState<string>(
    assignedTo ? String(assignedTo) : ""
  )
  const [message, setMessage] = useState<string | null>(null)

  function save() {
    setMessage(null)

    startTransition(async () => {
      const result = await updateMessageMetaAction(id, {
        status: nextStatus,
        assignedTo: nextAssignee ? Number(nextAssignee) : null,
      })

      setMessage(result.message)

      if (result.success) router.refresh()
    })
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="message-status" className="text-xs font-semibold">
            وضعیت
          </label>
          <Select
            id="message-status"
            value={nextStatus}
            onChange={(event) =>
              setNextStatus(event.target.value as MessageStatus)
            }
          >
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="message-assignee" className="text-xs font-semibold">
            مسئول پاسخ‌گویی
          </label>
          <Select
            id="message-assignee"
            value={nextAssignee}
            onChange={(event) => setNextAssignee(event.target.value)}
          >
            <option value="">بدون مسئول</option>
            {assignees.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <Button type="button" size="sm" loading={isPending} onClick={save}>
        ذخیره وضعیت
      </Button>

      {message && (
        <p className="text-[11px] font-semibold text-muted-foreground">
          {message}
        </p>
      )}
    </div>
  )
}
