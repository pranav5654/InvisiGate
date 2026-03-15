import React, { createContext, useContext, useState, useEffect } from 'react'
import { API_BASE_URL, API_ENDPOINTS } from '../config'

interface AuthContextType {
  isAuthenticated: boolean
  isLoading: boolean
  login: (email: string, password: string, keepLoggedIn?: boolean) => Promise<void>
  logout: () => void
  user: { name: string; email: string } | null
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [user, setUser] = useState<{ name: string; email: string } | null>(null)

  useEffect(() => {
    const auth = localStorage.getItem('auth')
    if (auth) {
      try {
        const authData = JSON.parse(auth)
        if (authData.token && authData.user) {
          // Verify token is still valid by making a test request
          fetch(`${API_BASE_URL}${API_ENDPOINTS.USER_PROFILE}`, {
            headers: {
              'Authorization': `Bearer ${authData.token}`
            }
          })
          .then(res => {
            if (res.ok) {
              setIsAuthenticated(true)
              setUser(authData.user)
            } else {
              // Token invalid, clear auth
              localStorage.removeItem('auth')
              setIsAuthenticated(false)
              setUser(null)
            }
            setIsLoading(false)
          })
          .catch(() => {
            // Network error, but keep user logged in if token exists
            setIsAuthenticated(true)
            setUser(authData.user)
            setIsLoading(false)
          })
        } else {
          setIsLoading(false)
        }
      } catch (e) {
        localStorage.removeItem('auth')
        setIsLoading(false)
      }
    } else {
      setIsLoading(false)
    }
  }, [])

  const login = async (email: string, password: string, keepLoggedIn: boolean = false) => {
    const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.LOGIN}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password, keepLoggedIn }),
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Please input Correct User Details!' }))
      throw new Error(error.error || 'Please input Correct User Details!')
    }

    const data = await response.json()
    setIsAuthenticated(true)
    setUser(data.user)
    localStorage.setItem('auth', JSON.stringify({ token: data.token, user: data.user, keepLoggedIn }))
  }

  const logout = () => {
    setIsAuthenticated(false)
    setUser(null)
    localStorage.removeItem('auth')
  }

  return (
    <AuthContext.Provider value={{ isAuthenticated, isLoading, login, logout, user }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

