import type { SafeUser } from "@/app/feature/auth/types"

import { PERMISSION_MODULES } from "./defaults"
import {
  assignStaffRolesRepository,
  createRoleWithPermissionsRepository,
  deleteSessionsForUsersRepository,
  getActiveUserIdsForRoleRepository,
  getAllPermissionsRepository,
  getRoleByIdRepository,
  getRolePermissionKeysRepository,
  getRolesByIdsRepository,
  getRolesRepository,
  getStaffCandidatesRepository,
  getStaffDetailRepository,
  getStaffListRepository,
  getSuperAdminUserIdsRepository,
  isActiveSuperAdminRepository,
  roleKeyExistsRepository,
  setStaffActiveRepository,
  softDeleteRoleRepository,
  updateRoleWithPermissionsRepository,
  writeRbacAuditRepository,
} from "./repository"
import {
  roleFormSchema,
  staffRolesSchema,
  staffStatusSchema,
} from "./schema"
import type {
  RbacActionState,
  RoleDetail,
  RoleListItem,
  RoleManagementContext,
  RolePermissionState,
  RoleUserState,
  StaffDetail,
  StaffListQuery,
  StaffListResult,
} from "./types"

/* ==========================================================================
   READ
   ========================================================================== */

export async function getRoles(): Promise<RoleListItem[]> {
  return getRolesRepository()
}

export async function getRoleDetail(
  id: number
): Promise<RoleDetail | null> {
  if (!Number.isInteger(id) || id <= 0) return null
  return getRoleByIdRepository(id)
}

export async function getRoleManagementContext(): Promise<RoleManagementContext> {
  const permissions = await getAllPermissionsRepository()

  const groups = Object.entries(PERMISSION_MODULES)
    .map(([module, label]) => ({
      module,
      label,
      permissions: permissions.filter(
        (permission) => permission.module === module
      ),
    }))
    .filter((group) => group.permissions.length > 0)

  return { permissions, groups }
}

export async function getStaffList(
  query: StaffListQuery
): Promise<StaffListResult> {
  const { rows, total, page, pageSize } =
    await getStaffListRepository(query)

  return {
    items: rows,
    total,
    page,
    pageSize,
    pageCount: Math.max(Math.ceil(total / pageSize), 1),
  }
}

export async function getStaffDetail(
  id: number
): Promise<StaffDetail | null> {
  if (!Number.isInteger(id) || id <= 0) return null
  return getStaffDetailRepository(id)
}

export async function getStaffCandidates(search: string) {
  const term = search.trim()
  if (term.length < 2) return []
  return getStaffCandidatesRepository(term)
}

/* ==========================================================================
   GUARDS / HELPERS
   ========================================================================== */

function actorCanGrantKeys(
  actor: SafeUser,
  keys: string[]
): boolean {
  if (actor.isSuperAdmin) return true
  const owned = new Set(actor.permissions)
  return keys.every((key) => owned.has(key))
}

function error(message: string): RbacActionState {
  return { success: false, message }
}

function validatePermissionsExist(
  ids: number[],
  allPermissionIds: Set<number>
): boolean {
  return ids.every((id) => allPermissionIds.has(id))
}

/* ==========================================================================
   ROLE CRUD
   ========================================================================== */

export async function createRole(
  input: unknown,
  actor: SafeUser
): Promise<RolePermissionState> {
  const parsed = roleFormSchema.safeParse(input)

  if (!parsed.success) {
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ??
        "اطلاعات نقش معتبر نیست.",
    }
  }

  const permissions = await getAllPermissionsRepository()
  const permissionIdSet = new Set(
    permissions.map((permission) => permission.id)
  )

  if (
    !validatePermissionsExist(
      parsed.data.permissionIds,
      permissionIdSet
    )
  ) {
    return error("یکی از دسترسی‌های انتخاب‌شده معتبر نیست.")
  }

  const selectedPermissions = permissions.filter((permission) =>
    parsed.data.permissionIds.includes(permission.id)
  )

  if (
    !actorCanGrantKeys(
      actor,
      selectedPermissions.map((permission) => permission.key)
    )
  ) {
    return error(
      "شما نمی‌توانید دسترسی‌ای بیشتر از دسترسی‌های خود به نقش جدید بدهید."
    )
  }

  if (await roleKeyExistsRepository(parsed.data.key)) {
    return error("کلید نقش قبلاً استفاده شده است.")
  }
  try {
    const role = createRoleWithPermissionsRepository(
      {
        key: parsed.data.key,
        name: parsed.data.name,
        description: parsed.data.description ?? null,
      },
      parsed.data.permissionIds
    )

    writeRbacAuditRepository({
      actorId: actor.id,
      action: "ROLE_CREATED",
      entity: "role",
      entityId: role.id,
      description: `نقش «${role.name}» ایجاد شد.`,
      metadata: {
        key: role.key,
        permissionKeys: selectedPermissions.map(
          (permission) => permission.key
        ),
      },
    })

    return {
      success: true,
      roleId: role.id,
      message: "نقش جدید با موفقیت ایجاد شد.",
    }
  } catch (cause) {
    console.error("[createRole]", cause)
    return error("ایجاد نقش انجام نشد. کلید نقش را بررسی کنید.")
  }
}

export async function updateRole(
  id: number,
  input: unknown,
  actor: SafeUser
): Promise<RolePermissionState> {
  if (!Number.isInteger(id) || id <= 0) {
    return error("شناسه نقش معتبر نیست.")
  }

  const current = await getRoleByIdRepository(id)

  if (!current) {
    return error("نقش موردنظر پیدا نشد.")
  }

  if (current.isSuperAdmin) {
    return error("نقش مدیر کل قابل ویرایش نیست.")
  }

  if (current.isSystem && !actor.isSuperAdmin) {
    return error(
      "نقش‌های سیستمی فقط توسط مدیر کل قابل ویرایش هستند."
    )
  }

  const parsed = roleFormSchema.safeParse(input)

  if (!parsed.success) {
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ??
        "اطلاعات نقش معتبر نیست.",
    }
  }

  if (current.isSystem && parsed.data.key !== current.key) {
    return error("کلید نقش‌های سیستمی قابل تغییر نیست.")
  }

  if (await roleKeyExistsRepository(parsed.data.key, id)) {
    return error("کلید نقش قبلاً استفاده شده است.")
  }

  const permissions = await getAllPermissionsRepository()
  const permissionIdSet = new Set(
    permissions.map((permission) => permission.id)
  )

  if (
    !validatePermissionsExist(
      parsed.data.permissionIds,
      permissionIdSet
    )
  ) {
    return error("یکی از دسترسی‌های انتخاب‌شده معتبر نیست.")
  }

  const selectedPermissions = permissions.filter((permission) =>
    parsed.data.permissionIds.includes(permission.id)
  )

  if (
    !actorCanGrantKeys(
      actor,
      selectedPermissions.map((permission) => permission.key)
    )
  ) {
    return error(
      "شما نمی‌توانید دسترسی‌ای بیشتر از دسترسی‌های خود به این نقش بدهید."
    )
  }

  try {
    const role = updateRoleWithPermissionsRepository(
      id,
      {
        key: parsed.data.key,
        name: parsed.data.name,
        description: parsed.data.description ?? null,
      },
      parsed.data.permissionIds
    )

    if (!role) {
      return error("نقش موردنظر پیدا نشد.")
    }

    const affectedUsers = await getActiveUserIdsForRoleRepository(id)

    // Force a fresh login so the new permission set is loaded everywhere.
    deleteSessionsForUsersRepository(affectedUsers)

    writeRbacAuditRepository({
      actorId: actor.id,
      action: "ROLE_UPDATED",
      entity: "role",
      entityId: id,
      description: `نقش «${role.name}» ویرایش شد.`,
      metadata: {
        before: {
          name: current.name,
          key: current.key,
          permissionKeys: current.permissions.map(
            (permission) => permission.key
          ),
        },
        after: {
          name: role.name,
          key: role.key,
          permissionKeys: selectedPermissions.map(
            (permission) => permission.key
          ),
        },
        affectedUserCount: affectedUsers.length,
      },
    })

    return {
      success: true,
      roleId: id,
      message:
        affectedUsers.length > 0
          ? `نقش ذخیره شد و نشست ${affectedUsers.length} کاربر برای اعمال دسترسی جدید بسته شد.`
          : "نقش با موفقیت ذخیره شد.",
    }
  } catch (cause) {
    console.error("[updateRole]", cause)
    return error("ذخیره نقش انجام نشد.")
  }
}

export async function deleteRole(
  id: number,
  actor: SafeUser
): Promise<RolePermissionState> {
  if (!Number.isInteger(id) || id <= 0) {
    return error("شناسه نقش معتبر نیست.")
  }

  const current = await getRoleByIdRepository(id)

  if (!current) {
    return error("نقش موردنظر پیدا نشد.")
  }

  if (current.isSuperAdmin) {
    return error("نقش مدیر کل قابل حذف نیست.")
  }

  if (current.isSystem) {
    return error("نقش‌های سیستمی قابل حذف نیستند.")
  }

  if (current.activeUserCount > 0) {
    return error(
      "این نقش به یک یا چند کارمند فعال اختصاص دارد. ابتدا نقش را از آن‌ها بگیرید."
    )
  }

  try {
    const role = softDeleteRoleRepository(id)

    if (!role) {
      return error("نقش موردنظر پیدا نشد.")
    }

    writeRbacAuditRepository({
      actorId: actor.id,
      action: "ROLE_DELETED",
      entity: "role",
      entityId: id,
      description: `نقش «${current.name}» حذف شد.`,
      metadata: {
        key: current.key,
        permissionKeys: current.permissions.map(
          (permission) => permission.key
        ),
      },
    })

    return {
      success: true,
      roleId: id,
      message: "نقش با موفقیت حذف شد.",
    }
  } catch (cause) {
    console.error("[deleteRole]", cause)
    return error("حذف نقش انجام نشد.")
  }
}

/* ==========================================================================
   STAFF MUTATIONS
   ========================================================================== */

export async function assignStaffRoles(
  input: unknown,
  actor: SafeUser
): Promise<RoleUserState> {
  const parsed = staffRolesSchema.safeParse(input)

  if (!parsed.success) {
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ??
        "اطلاعات تخصیص نقش معتبر نیست.",
    }
  }

  const { userId, roleIds } = parsed.data

  if (userId === actor.id) {
    return error(
      "برای جلوگیری از قفل‌شدن حساب، نمی‌توانید نقش‌های خودتان را تغییر دهید."
    )
  }

  const target = await getStaffDetailRepository(userId)

  if (!target) {
    return error("کاربر موردنظر پیدا نشد.")
  }

  const selectedRoles = await getRolesByIdsRepository(roleIds)

  if (selectedRoles.length !== new Set(roleIds).size) {
    return error("یکی از نقش‌های انتخاب‌شده معتبر نیست.")
  }

  const targetIsSuperAdmin = await isActiveSuperAdminRepository(userId)

  if (
    !actor.isSuperAdmin &&
    (targetIsSuperAdmin ||
      selectedRoles.some((role) => role.isSuperAdmin))
  ) {
    return error(
      "فقط مدیر کل می‌تواند نقش مدیر کل را تخصیص دهد یا از کاربری بگیرد."
    )
  }

  if (!actor.isSuperAdmin) {
    const permissionRows = await getRolePermissionKeysRepository(
      selectedRoles.map((role) => role.id)
    )

    if (
      !actorCanGrantKeys(
        actor,
        permissionRows.map((row) => row.permissionKey)
      )
    ) {
      return error(
        "شما نمی‌توانید نقشی با دسترسی‌های بیشتر از سطح دسترسی خودتان تخصیص دهید."
      )
    }
  }

  // Removing the super admin role from the last active super admin would lock
  // everyone out of role management.
  const targetKeepsSuperAdmin = selectedRoles.some(
    (role) => role.isSuperAdmin
  )

  if (targetIsSuperAdmin && !targetKeepsSuperAdmin) {
    const superAdmins = await getSuperAdminUserIdsRepository()
    const remaining = superAdmins.filter((id) => id !== userId)

    if (remaining.length === 0) {
      return error(
        "این کاربر آخرین مدیر کل فعال است و نقش او قابل حذف نیست."
      )
    }
  }

  const currentRoleIds = new Set(target.activeRoleIds)
  const desiredRoleIds = new Set(selectedRoles.map((role) => role.id))

  const addedRoles = selectedRoles.filter(
    (role) => !currentRoleIds.has(role.id)
  )
  const removedRoles = target.history.filter(
    (item) =>
      item.isActive && !desiredRoleIds.has(item.roleId)
  )

  try {
    assignStaffRolesRepository(
      {
        userId,
        roleIds: selectedRoles.map((role) => role.id),
      },
      actor.id
    )

    writeRbacAuditRepository({
      actorId: actor.id,
      action: "STAFF_ROLES_UPDATED",
      entity: "staff",
      entityId: userId,
      description:
        `نقش‌های کارمند «${target.user.name}» به‌روزرسانی شد.` +
        (addedRoles.length > 0
          ? ` افزوده: ${addedRoles.map((role) => role.name).join("، ")}.`
          : "") +
        (removedRoles.length > 0
          ? ` حذف‌شده: ${removedRoles.map((item) => item.roleName).join("، ")}.`
          : ""),
      metadata: {
        beforeRoleKeys: target.history
          .filter((item) => item.isActive)
          .map((item) => item.roleKey),
        afterRoleKeys: selectedRoles.map((role) => role.key),
        addedRoleKeys: addedRoles.map((role) => role.key),
        removedRoleKeys: removedRoles.map((item) => item.roleKey),
      },
    })

    return {
      success: true,
      userId,
      message:
        "نقش‌های کارمند ذخیره شد و نشست‌های قبلی او بسته شد.",
    }
  } catch (cause) {
    console.error("[assignStaffRoles]", cause)
    return error("ذخیره نقش‌های کارمند انجام نشد.")
  }
}

export async function setStaffActive(
  input: unknown,
  actor: SafeUser
): Promise<RoleUserState> {
  const parsed = staffStatusSchema.safeParse(input)

  if (!parsed.success) {
    return {
      success: false,
      message: "اطلاعات وضعیت کارمند معتبر نیست.",
    }
  }

  const { userId, isActive } = parsed.data

  if (userId === actor.id) {
    return error(
      "برای جلوگیری از قفل‌شدن حساب، نمی‌توانید وضعیت دسترسی خودتان را تغییر دهید."
    )
  }

  const target = await getStaffDetailRepository(userId)

  if (!target || !target.staff.isStaff) {
    return error("این کاربر هنوز به عنوان کارمند ثبت نشده است.")
  }

  const targetIsSuperAdmin = await isActiveSuperAdminRepository(userId)

  if (!isActive && !actor.isSuperAdmin && targetIsSuperAdmin) {
    return error(
      "فقط مدیر کل می‌تواند دسترسی یک مدیر کل را غیرفعال کند."
    )
  }

  if (!isActive && targetIsSuperAdmin) {
    const superAdmins = await getSuperAdminUserIdsRepository()
    const remaining = superAdmins.filter((id) => id !== userId)

    if (remaining.length === 0) {
      return error(
        "این کاربر آخرین مدیر کل فعال است و دسترسی او قابل غیرفعال‌سازی نیست."
      )
    }
  }

  try {
    const updated = setStaffActiveRepository(userId, isActive)

    if (!updated) {
      return error("پروفایل کارمند پیدا نشد.")
    }

    writeRbacAuditRepository({
      actorId: actor.id,
      action: isActive ? "STAFF_ACTIVATED" : "STAFF_DEACTIVATED",
      entity: "staff",
      entityId: userId,
      description: isActive
        ? `دسترسی کارمند «${target.user.name}» فعال شد.`
        : `دسترسی کارمند «${target.user.name}» غیرفعال شد.`,
      metadata: {
        before: { isActive: target.staff.isActive },
        after: { isActive },
      },
    })

    return {
      success: true,
      userId,
      message: isActive
        ? "دسترسی کارمند فعال شد."
        : "دسترسی کارمند غیرفعال شد و نشست‌های او بسته شد.",
    }
  } catch (cause) {
    console.error("[setStaffActive]", cause)
    return error("تغییر وضعیت کارمند انجام نشد.")
  }
}
