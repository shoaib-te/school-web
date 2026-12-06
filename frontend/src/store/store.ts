import { configureStore, createListenerMiddleware, type UnknownAction } from '@reduxjs/toolkit'
import toast from 'react-hot-toast'
import { getApiErrorMessage } from '../lib/api'
import authReducer from './authSlice'
import { schoolApi } from './api'

function responseMessage(value: unknown): string | undefined {
  if (typeof value !== 'object' || value === null || !('message' in value)) return
  return typeof value.message === 'string' && value.message.trim()
    ? value.message
    : undefined
}

function mutationSuccessMessage(endpoint: string, args: unknown, response: unknown): string {
  const message = responseMessage(response)
  if (message) return message

  if (endpoint === 'login') return 'Signed in successfully.'
  if (endpoint === 'changePassword') return 'Password changed successfully.'
  if (endpoint === 'registerAccount') return 'Account created successfully.'

  if (typeof args === 'object' && args !== null && 'method' in args) {
    if (args.method === 'DELETE') return 'Deleted successfully.'
    if (args.method === 'PATCH') return 'Updated successfully.'
    if (args.method === 'POST') return 'Created successfully.'
  }
  return 'Request completed successfully.'
}

const notifications = createListenerMiddleware()

type MutationFulfilledAction = {
  meta: { arg: { endpointName: string; originalArgs: unknown } }
  payload: unknown
}

type MutationRejectedAction = {
  payload?: unknown
  error?: unknown
}

const notifiedEndpoints = new Set([
  'login',
  'forgotPassword',
  'resetPassword',
  'changePassword',
  'backendMutation',
  'registerAccount',
])

function isMutationFulfilledAction(action: UnknownAction): action is UnknownAction & MutationFulfilledAction {
  if (typeof action !== 'object' || action === null || !('type' in action) || typeof action.type !== 'string') {
    return false
  }
  if (!action.type.endsWith('/fulfilled') || !('meta' in action) || typeof action.meta !== 'object' || action.meta === null) {
    return false
  }
  if (!('arg' in action.meta) || typeof action.meta.arg !== 'object' || action.meta.arg === null) {
    return false
  }
  return 'endpointName' in action.meta.arg &&
    typeof action.meta.arg.endpointName === 'string' &&
    notifiedEndpoints.has(action.meta.arg.endpointName) &&
    'originalArgs' in action.meta.arg &&
    'payload' in action
}

function isMutationRejectedAction(action: UnknownAction): action is UnknownAction & MutationRejectedAction {
  if (typeof action !== 'object' || action === null || !('type' in action) || typeof action.type !== 'string') {
    return false
  }
  if (!action.type.endsWith('/rejected') || !('meta' in action) || typeof action.meta !== 'object' || action.meta === null) {
    return false
  }
  if (!('arg' in action.meta) || typeof action.meta.arg !== 'object' || action.meta.arg === null) {
    return false
  }
  return 'endpointName' in action.meta.arg &&
    typeof action.meta.arg.endpointName === 'string' &&
    notifiedEndpoints.has(action.meta.arg.endpointName) &&
    ('payload' in action || 'error' in action)
}

notifications.startListening({
  matcher: isMutationFulfilledAction,
  effect: (action) => {
    toast.success(mutationSuccessMessage(
      action.meta.arg.endpointName,
      action.meta.arg.originalArgs,
      action.payload,
    ))
  },
})

notifications.startListening({
  matcher: isMutationRejectedAction,
  effect: (action) => {
    toast.error(getApiErrorMessage(action.payload ?? action.error))
  },
})

export const store = configureStore({
  reducer: {
    auth: authReducer,
    [schoolApi.reducerPath]: schoolApi.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().prepend(notifications.middleware).concat(schoolApi.middleware),
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
