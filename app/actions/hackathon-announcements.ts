'use server'

import { revalidatePath, unstable_noStore as noStore } from 'next/cache'
import {
  getHackathonAnnouncements,
  createHackathonAnnouncement,
  deleteHackathonAnnouncement,
  AnnouncementPriority,
  HackathonAnnouncement,
} from '@/lib/hackathon-announcements'

export type { AnnouncementPriority, HackathonAnnouncement }

export async function getHackathonAnnouncementsAction(): Promise<{
  success: boolean
  announcements: HackathonAnnouncement[]
}> {
  noStore()
  try {
    const announcements = await getHackathonAnnouncements()
    return { success: true, announcements }
  } catch {
    return { success: false, announcements: [] }
  }
}

export async function adminCreateHackathonAnnouncementAction(input: {
  title: string
  message: string
  priority?: AnnouncementPriority
}): Promise<{
  success: boolean
  announcement?: HackathonAnnouncement
  error?: string
}> {
  if (!input.title?.trim() || !input.message?.trim()) {
    return { success: false, error: 'Title and message are required.' }
  }

  try {
    const announcement = await createHackathonAnnouncement({
      title: input.title,
      message: input.message,
      priority: input.priority || 'general',
    })
    revalidatePath('/dashboard/hackathon')
    revalidatePath('/admin')
    return { success: true, announcement }
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to post announcement.',
    }
  }
}

export async function adminDeleteHackathonAnnouncementAction(id: string): Promise<{
  success: boolean
  error?: string
}> {
  if (!id) return { success: false, error: 'Announcement ID is required.' }
  try {
    await deleteHackathonAnnouncement(id)
    revalidatePath('/dashboard/hackathon')
    revalidatePath('/admin')
    return { success: true }
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to delete announcement.',
    }
  }
}
