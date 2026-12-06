/**
 * Order workflow permission requirements.
 *
 * One definition, used by the server guard (`actions/update-status.ts`) and by
 * the admin order UI, so a rendered transition and an accepted transition can
 * never disagree.
 */
export const ORDER_STATUS_TRANSITION_PERMISSIONS = {
  /** Physical movement of the parcel: shipping and delivery recording. */
  shipping: ["shipping.update_status", "orders.process"],
  /** All other workflow steps: confirm, process, cancel. */
  workflow: ["orders.process", "orders.approve"],
} as const

/** Statuses recorded through the shipping permission. */
export const SHIPPING_ORDER_STATUSES = ["shipped", "delivered"] as const

export function orderStatusRequirement(
  status: string
): readonly string[] {
  return (SHIPPING_ORDER_STATUSES as readonly string[]).includes(status)
    ? ORDER_STATUS_TRANSITION_PERMISSIONS.shipping
    : ORDER_STATUS_TRANSITION_PERMISSIONS.workflow
}

/**
 * Narrows a task's allowed transitions to the ones the actor may actually
 * perform, using the same requirement as the server action.
 */
export function permittedOrderTransitions<T extends string>(
  transitions: readonly T[],
  canAny: (permissions: readonly string[]) => boolean
): T[] {
  return transitions.filter((status) => canAny(orderStatusRequirement(status)))
}
