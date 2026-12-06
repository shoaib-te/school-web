export function getApiErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const apiError = error as {
      status?: number | string
      data?: { message?: unknown; error?: unknown }
      error?: string
    }
    if (typeof apiError.data?.message === 'string') return apiError.data.message
    if (typeof apiError.data?.error === 'string') return apiError.data.error
    if (apiError.status === 401) return 'Authentication is required or your session has expired.'
    if (apiError.status === 403) return 'Your account does not have permission to perform this action.'
    if (typeof apiError.error === 'string') return apiError.error
  }

  return 'Unable to connect to the school API. Check that the backend is running.'
}

export function getBiometricErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    return getApiErrorMessage(error)
  }

  if (error instanceof Error) {
    switch (error.name) {
      case 'NotAllowedError':
        return 'Biometric verification was canceled or timed out. Please try again.'
      case 'NotSupportedError':
        return 'This browser or device does not support passkey authentication.'
      case 'SecurityError':
        return 'Passkeys require HTTPS and a matching WebAuthn domain configuration.'
      case 'InvalidStateError':
        return 'This passkey is already registered on this device.'
      case 'AbortError':
        return 'The biometric request was interrupted. Please try again.'
      default:
        return error.message || 'Biometric verification failed. Please try again.'
    }
  }

  return getApiErrorMessage(error)
}
