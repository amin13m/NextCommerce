export type RbacActionState = {
  success: boolean
  message?: string
}

export type RolePermissionState = RbacActionState & {
  roleId?: number
}

export type RoleUserState = RbacActionState & {
  userId?: number
}

export type RoleListItem = {
  id: number
  key: string
  name: string
  description: string | null
  isSystem: boolean
  isSuperAdmin: boolean
  permissionCount: number
  permissionModules: string[]
  activeUserCount: number
  createdAt: Date | null
}

export type PermissionItem = {
  id: number
  key: string
  name: string
  description: string | null
  module: string
  action: string
  sortOrder: number
}

export type RoleDetail = RoleListItem & {
  permissionIds: number[]
  permissions: PermissionItem[]
}

export type StaffListQuery = {
  search?: string
  status?: "all" | "active" | "inactive"
  page?: number
  pageSize?: number
}

export type StaffListItem = {
  id: number
  name: string
  email: string
  isActive: boolean
  profileActive: boolean
  staffActive: boolean
  roleNames: string[]
  createdAt: Date | null
}

export type StaffListResult = {
  items: StaffListItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
}

export type StaffAssignmentHistoryItem = {
  id: number
  roleId: number
  roleKey: string
  roleName: string
  isActive: boolean
  assignedAt: Date | null
  assignedByName: string | null
  revokedAt: Date | null
  revokedByName: string | null
}

export type StaffDetail = {
  user: {
    id: number
    name: string
    email: string
    phone: string | null
    role: string
    isActive: boolean
    createdAt: Date | null
  }
  staff: {
    isStaff: boolean
    isActive: boolean
    createdAt: Date | null
  }
  activeRoleIds: number[]
  history: StaffAssignmentHistoryItem[]
}

export type StaffCandidate = {
  id: number
  name: string
  email: string
  orderCount: number
  totalSpent: number
  createdAt: Date | null
}

export type RoleManagementContext = {
  permissions: PermissionItem[]
  groups: Array<{
    module: string
    label: string
    permissions: PermissionItem[]
  }>
}
