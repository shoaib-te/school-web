import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import type { SchoolStat } from '../types/school'

export type ApiRole = 'admin' | 'teacher' | 'student' | 'parent'

export interface ApiUser {
  id: string
  email: string
  fullName: string | null
  profileImageUrl?: string | null
  role: ApiRole
  createdAt: string
  studentAccount?: { id: string } | null
  teacherAccount?: { id: string } | null
  parentAccount?: { id: string } | null
}

export interface ApiRecord {
  id: string
  [key: string]: unknown
}

export interface ApiPage<T = ApiRecord> {
  data: T[]
  meta?: { page: number; limit: number; total: number }
}

export interface AccountPayload {
  fullName: string
  email: string
  password: string
  role: ApiRole
  admissionNumber?: string
  dateOfBirth?: string
  employeeNumber?: string
  hireDate?: string
  phone?: string
}

interface LoginPayload {
  email: string
  password: string
}

interface LoginResponse {
  token: string
  user: ApiUser
}

interface ForgotPasswordPayload {
  email: string
}

interface ResetPasswordPayload {
  token: string
  newPassword: string
}

interface BackendQuery {
  path: string
  params?: Record<string, string | number | boolean | undefined>
}

interface BackendMutation {
  path: string
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: Record<string, unknown>
}

interface DashboardResponse {
  stats: SchoolStat[]
}

export const schoolApi = createApi({
  reducerPath: 'schoolApi',
  baseQuery: fetchBaseQuery({
    baseUrl: import.meta.env.VITE_API_URL || '',
    credentials: 'include',
    prepareHeaders: (headers) => {
      const token = localStorage.getItem('school_access_token')
      if (token) headers.set('Authorization', `Bearer ${token}`)
      return headers
    },
  }),
  tagTypes: ['Auth', 'Backend', 'Student', 'Teacher', 'Parent', 'Payment'],
  endpoints: (builder) => ({
    login: builder.mutation<LoginResponse, LoginPayload>({
      query: (body) => ({ url: '/api/auth/login', method: 'POST', body }),
      invalidatesTags: ['Auth'],
    }),
    forgotPassword: builder.mutation<{ message: string }, ForgotPasswordPayload>({
      query: (body) => ({ url: '/api/auth/forgot-password', method: 'POST', body }),
    }),
    resetPassword: builder.mutation<{ message: string }, ResetPasswordPayload>({
      query: (body) => ({ url: '/api/auth/reset-password', method: 'POST', body }),
    }),
    currentUser: builder.query<ApiUser, void>({
      query: () => '/api/auth/me',
      providesTags: ['Auth'],
    }),
    dashboard: builder.query<DashboardResponse, void>({
      query: () => '/api/dashboard',
      providesTags: ['Backend'],
    }),
    changePassword: builder.mutation<{ message: string }, {
      currentPassword: string
      newPassword: string
    }>({
      query: (body) => ({ url: '/api/auth/change-password', method: 'POST', body }),
    }),
    updateProfileImage: builder.mutation<ApiUser, { profileImageUrl: string | null }>({
      query: (body) => ({ url: '/api/auth/profile-image', method: 'PATCH', body }),
      invalidatesTags: ['Auth'],
    }),
    backendQuery: builder.query<unknown, BackendQuery>({
      query: ({ path, params }) => ({
        url: `/api${path}`,
        params,
      }),
      providesTags: ['Backend'],
    }),
    backendMutation: builder.mutation<unknown, BackendMutation>({
      query: ({ path, method, body }) => ({
        url: `/api${path}`,
        method,
        ...(body && { body }),
      }),
      invalidatesTags: [
        'Backend',
        'Student',
        'Teacher',
        'Parent',
        'Payment',
      ],
    }),
    listStudents: builder.query<ApiPage, { page?: number; limit?: number } | void>({
      query: (params) => ({ url: '/api/students', params: params ?? {} }),
      providesTags: ['Student'],
    }),
    listTeachers: builder.query<ApiPage, { page?: number; limit?: number } | void>({
      query: (params) => ({ url: '/api/teachers', params: params ?? {} }),
      providesTags: ['Teacher'],
    }),
    listParents: builder.query<ApiPage, { page?: number; limit?: number } | void>({
      query: (params) => ({ url: '/api/parents', params: params ?? {} }),
      providesTags: ['Parent'],
    }),
    registerAccount: builder.mutation<ApiUser, AccountPayload>({
      query: (body) => ({ url: '/api/auth/register', method: 'POST', body }),
      invalidatesTags: ['Student', 'Teacher', 'Parent', { type: 'Backend', id: '/users' }],
    }),
  }),
})

export const {
  useLoginMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useCurrentUserQuery,
  useDashboardQuery,
  useChangePasswordMutation,
  useUpdateProfileImageMutation,
  useBackendQueryQuery,
  useBackendMutationMutation,
  useListStudentsQuery,
  useListTeachersQuery,
  useListParentsQuery,
  useRegisterAccountMutation,
} = schoolApi
