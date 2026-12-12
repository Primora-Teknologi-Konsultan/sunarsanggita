import { useNotificationHistory } from '@/hooks/useNotificationHistory'
import { getConfirmationNotifications } from '@/services/scheduleConfirmations'

export function useConfirmationNotifications(filters, search) {
  return useNotificationHistory(filters, search, getConfirmationNotifications)
}
