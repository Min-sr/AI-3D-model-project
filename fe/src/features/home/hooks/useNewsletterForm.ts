import { useState, type FormEvent } from 'react'
import { adminApi } from '@/features/admin/services/adminApi'

export function useNewsletterForm() {
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [isError, setIsError] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = email.trim()
    if (!trimmed) {
      setIsError(true)
      setFeedback('Vui lòng nhập địa chỉ email của bạn.')
      return
    }

    try {
      setSubmitting(true)
      setIsError(false)
      setFeedback('')
      const res = await adminApi.subscribeNewsletter(trimmed)
      setFeedback(res.message)
      if (!res.already_subscribed) {
        setEmail('')
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { detail?: string | Array<{ msg?: string }> } } }
      const detail = apiErr?.response?.data?.detail
      const message = Array.isArray(detail)
        ? detail[0]?.msg || 'Địa chỉ email không hợp lệ.'
        : detail || 'Không thể đăng ký nhận tin lúc này. Vui lòng thử lại.'
      setIsError(true)
      setFeedback(message)
    } finally {
      setSubmitting(false)
    }
  }

  return { email, setEmail, submitting, feedback, isError, handleSubmit }
}
