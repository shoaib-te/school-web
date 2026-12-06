import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { ApiUser } from './api'

interface AuthState {
  user: ApiUser | null
  token: string | null
}

const initialState: AuthState = {
  user: null,
  token: localStorage.getItem('school_access_token'),
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setUser(state, action: PayloadAction<ApiUser | null>) {
      state.user = action.payload
    },
    setToken(state, action: PayloadAction<string | null>) {
      state.token = action.payload
      if (action.payload) localStorage.setItem('school_access_token', action.payload)
      else localStorage.removeItem('school_access_token')
    },
  },
})

export const { setUser, setToken } = authSlice.actions
export default authSlice.reducer
