import { useNotificationHistory } from '@/hooks/useNotificationHistory'
import { getConfirmationNotifications } from '@/services/scheduleConfirmations'
import { notificationPeriodDates } from '@/services/reminders'

function fetchPeriodConfirmations(filters, options) {
  return getConfirmationNotifications({ ...filters, ...notificationPeriodDates(filters, filters.today) }, options)
}

export function useConfirmationNotifications(filters, search) {
  return useNotificationHistory(filters, search, fetchPeriodConfirmations)
}
