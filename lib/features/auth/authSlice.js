import { createSlice } from "@reduxjs/toolkit";

const initialState = {
    user: null,
    token: null,
    isAuthenticated: false,
    loading: true,
}

export const authSlice = createSlice({
    name: 'auth',
    initialState,
    reducers: {
        setAuth: (state, action) => {
            state.user = action.payload.user
            state.token = action.payload.token ?? null
            state.isAuthenticated = true
            state.loading = false
        },
        logout: (state) => {
            state.user = null
            state.token = null
            state.isAuthenticated = false
            state.loading = false
            if (typeof window !== 'undefined') {
                try {
                    localStorage.removeItem('token')
                    localStorage.removeItem('refreshToken')
                    localStorage.removeItem('user')
                    localStorage.removeItem('adminKey')
                    localStorage.removeItem('pendingCartItem')
                    localStorage.removeItem('gocart_guest_cart')
                    sessionStorage.removeItem('pendingCartItem')
                    sessionStorage.removeItem('gocart_stock_cache_v1')
                } catch {}
                fetch('/api/auth/logout', { method: 'POST', credentials: 'include', keepalive: true }).catch(() => {})
            }
        },
        setLoading: (state, action) => {
            state.loading = action.payload
        }
    }
})

export const { setAuth, logout, setLoading } = authSlice.actions
export default authSlice.reducer
