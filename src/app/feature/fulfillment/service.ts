import {
  assignFulfillmentRepository,
  advanceFulfillmentRepository,
  ensureFulfillmentForOrder,
  getCourierShipmentDetailRepository,
  getFulfillmentByIdRepository,
  getFulfillmentFormOptionsRepository,
  getFulfillmentListRepository,
} from "./repository"
import {
  assignFulfillmentSchema,
  courierTransitionSchema,
  transitionFulfillmentSchema,
} from "./schema"
import {
  COURIER_ALLOWED_TRANSITIONS,
  FULFILLMENT_STATUS_META,
  type CourierShipmentDetail,
  type CourierShipmentListItem,
  type FulfillmentDetail,
  type FulfillmentListQuery,
  type FulfillmentMutationResult,
  type FulfillmentStatus,
} from "./types"

export interface FulfillmentListResultTyped {
  items: Awaited<
    ReturnType<typeof getFulfillmentListRepository>
  >["rows"]
  total: number
  page: number
  pageSize: number
  pageCount: number
}

/* ==========================================================================
   LIST / DETAIL
   ========================================================================== */

export async function getFulfillmentList(
  query: FulfillmentListQuery,
  options?: { courierId?: number }
): Promise<FulfillmentListResultTyped> {
  const result = await getFulfillmentListRepository(query, options)

  return {
    items: result.rows.map((row) => ({
      ...row,
      status: row.status as FulfillmentStatus,
      itemCount: Number(row.itemCount ?? 0),
    })),
    total: result.total,
    page: result.page,
    pageSize: result.pageSize,
    pageCount: Math.max(Math.ceil(result.total / result.pageSize), 1),
  }
}

export async function getFulfillmentDetail(
  id: number
): Promise<FulfillmentDetail | null> {
  if (!Number.isInteger(id) || id <= 0) return null

  return getFulfillmentByIdRepository(id)
}

export async function ensureFulfillment(
  orderId: number,
  actorId: number | null
) {
  return ensureFulfillmentForOrder(orderId, actorId)
}

export async function getFulfillmentFormOptions() {
  return getFulfillmentFormOptionsRepository()
}

/* ==========================================================================
   ASSIGN
   ========================================================================== */

export async function assignFulfillmentService(
  input: unknown,
  actorId: number
): Promise<FulfillmentMutationResult> {
  const parsed = assignFulfillmentSchema.safeParse(input)

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "اطلاعات معتبر نیست.",
    }
  }

  const data = parsed.data

  if (
    data.warehouseId === undefined &&
    data.assignedUserId === undefined &&
    data.courierId === undefined &&
    !data.courierName?.trim()
  ) {
    return {
      success: false,
      message: "حداقل یک مورد برای تخصیص انتخاب کنید.",
    }
  }

  try {
    const result = assignFulfillmentRepository(
      {
        ...data,
        warehouseId: data.warehouseId ?? null,
        assignedUserId: data.assignedUserId ?? null,
        courierId: data.courierId ?? null,
        courierName: data.courierName ?? null,
        courierPhone: data.courierPhone ?? null,
        trackingCode: data.trackingCode ?? null,
        note: data.note ?? null,
      },
      actorId
    )

    return result
  } catch (error) {
    console.error("[assignFulfillmentService]", error)
    return {
      success: false,
      message: "خطایی هنگام تخصیص آماده‌سازی رخ داد.",
    }
  }
}

/* ==========================================================================
   TRANSITIONS
   ========================================================================== */

export async function advanceFulfillmentService(
  input: unknown,
  actorId: number
): Promise<FulfillmentMutationResult> {
  const parsed = transitionFulfillmentSchema.safeParse(input)

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "اطلاعات معتبر نیست.",
    }
  }

  const result = advanceFulfillmentRepository(
    {
      ...parsed.data,
      note: parsed.data.note ?? null,
      failureReason: parsed.data.failureReason ?? null,
      exceptionNote: parsed.data.exceptionNote ?? null,
      proofOfDelivery: parsed.data.proofOfDelivery ?? null,
      trackingCode: parsed.data.trackingCode ?? null,
    },
    actorId
  )

  return result
}

export async function getCourierShipments(
  courierId: number,
  query: FulfillmentListQuery
): Promise<{
  items: CourierShipmentListItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
}> {
  const result = await getFulfillmentListRepository(query, { courierId })

  return {
    items: result.rows.map((row) => ({
      id: row.id,
      orderId: row.orderId,
      status: row.status as FulfillmentStatus,
      customerName: row.customerName,
      customerPhone: null,
      city: row.city,
      itemCount: Number(row.itemCount ?? 0),
      trackingCode: null,
      failureReason: row.failureReason,
      updatedAt: row.updatedAt,
    })),
    total: result.total,
    page: result.page,
    pageSize: result.pageSize,
    pageCount: Math.max(Math.ceil(result.total / result.pageSize), 1),
  }
}

export async function getCourierShipmentDetail(
  id: number,
  courierId: number
): Promise<CourierShipmentDetail | null> {
  const detail = await getCourierShipmentDetailRepository(id, courierId)
  if (!detail) return null

  return {
    ...detail,
    allowedTransitions: COURIER_ALLOWED_TRANSITIONS[detail.status],
  }
}

export async function courierTransitionService(
  input: unknown,
  courierId: number
): Promise<FulfillmentMutationResult> {
  const parsed = courierTransitionSchema.safeParse(input)

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "اطلاعات معتبر نیست.",
    }
  }

  return advanceFulfillmentRepository(
    {
      fulfillmentId: parsed.data.fulfillmentId,
      status: parsed.data.status,
      note: parsed.data.note ?? null,
      failureReason: parsed.data.failureReason ?? null,
      proofOfDelivery: parsed.data.proofOfDelivery ?? null,
    },
    courierId,
    { courierOnly: true }
  )
}

/* ==========================================================================
   HELPERS
   ========================================================================== */

export function fulfillmentStatusLabel(status: FulfillmentStatus) {
  return FULFILLMENT_STATUS_META[status]?.label ?? status
}

export function getCourierAllowedTransitions(status: FulfillmentStatus) {
  return COURIER_ALLOWED_TRANSITIONS[status]
}
