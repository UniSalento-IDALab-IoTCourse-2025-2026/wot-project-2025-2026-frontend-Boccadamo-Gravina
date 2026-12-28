import { useCallback, useEffect, useRef, useState } from 'react'
import axiosInstance from '../services/axiosInstance'
import { ENDPOINTS } from '../constants/endpoints'

const POLL_INTERVAL_MS = 30_000

export function useNotifications({ enabled = false } = {}) {
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const intervalRef = useRef(null)

  const fetchNotifications = useCallback(async () => {
    if (!enabled) return
    try {
      const { data } = await axiosInstance.get(ENDPOINTS.notifications.list)
      setNotifications(data)
      setUnreadCount(data.filter((n) => !n.read).length)
      setError(null)
    } catch (err) {
      setError('Errore nel caricamento delle notifiche')
    }
  }, [enabled])

  useEffect(() => {
    if (!enabled) return
    setLoading(true)
    fetchNotifications().finally(() => setLoading(false))
    intervalRef.current = setInterval(fetchNotifications, POLL_INTERVAL_MS)
    return () => clearInterval(intervalRef.current)
  }, [enabled, fetchNotifications])

  const markAsRead = useCallback(async (id) => {
    try {
      const { data } = await axiosInstance.patch(ENDPOINTS.notifications.markAsRead(id))
      setNotifications((prev) => prev.map((n) => (n.id === id ? data : n)))
      setUnreadCount((prev) => Math.max(0, prev - 1))
    } catch {
      // silenzioso: non critico
    }
  }, [])

  const markAllAsRead = useCallback(async () => {
    try {
      await axiosInstance.patch(ENDPOINTS.notifications.markAllAsRead)
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
      setUnreadCount(0)
    } catch {
      // silenzioso: non critico
    }
  }, [])

  return { notifications, unreadCount, loading, error, fetchNotifications, markAsRead, markAllAsRead }
}
