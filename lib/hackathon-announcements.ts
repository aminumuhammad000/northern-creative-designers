import fs from 'fs'
import path from 'path'
import { createAdminClient } from '@/lib/supabase/admin'
import { isLocalDevMode } from '@/lib/supabase/local-db'
import type { Json } from '@/types/database.types'

export type AnnouncementPriority = 'general' | 'important' | 'schedule'

export interface HackathonAnnouncement {
  id: string
  title: string
  message: string
  priority: AnnouncementPriority
  author: string
  created_at: string
}

const ANNOUNCEMENT_AUDIT_ACTION = 'hackathon_announcement'

function getAnnouncementsFilePath(): string {
  return path.join(process.cwd(), '.data', 'hackathon-announcements.json')
}

function readLocalAnnouncements(): HackathonAnnouncement[] {
  const filePath = getAnnouncementsFilePath()
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf8')
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed
      }
    }
  } catch (err) {
    console.warn('[Hackathon Announcements] Failed to read local file:', err)
  }
  return []
}

function writeLocalAnnouncements(items: HackathonAnnouncement[]): void {
  try {
    const filePath = getAnnouncementsFilePath()
    const dir = path.dirname(filePath)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    fs.writeFileSync(filePath, JSON.stringify(items, null, 2), 'utf8')
  } catch (err) {
    console.warn('[Hackathon Announcements] Failed to write local file:', err)
  }
}

export async function getHackathonAnnouncements(): Promise<HackathonAnnouncement[]> {
  if (!isLocalDevMode()) {
    try {
      const adminSupabase = createAdminClient()
      const { data, error } = await adminSupabase
        .from('hackathon_audit_logs')
        .select('id, actor, details, created_at')
        .eq('action', ANNOUNCEMENT_AUDIT_ACTION)
        .order('created_at', { ascending: false })
        .limit(50)

      if (!error && Array.isArray(data)) {
        return data
          .map((row) => {
            const d = (row.details || {}) as Partial<HackathonAnnouncement>
            return {
              id: row.id,
              title: d.title || 'Hackathon Update',
              message: d.message || '',
              priority: (d.priority as AnnouncementPriority) || 'general',
              author: d.author || row.actor || 'Admin',
              created_at: d.created_at || row.created_at || new Date().toISOString(),
            }
          })
          .filter((a) => Boolean(a.message))
      }
    } catch (err) {
      console.warn('[Hackathon Announcements] Supabase read failed, falling back to local:', err)
    }
  }

  return readLocalAnnouncements().sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )
}

export async function createHackathonAnnouncement(input: {
  title: string
  message: string
  priority?: AnnouncementPriority
  author?: string
}): Promise<HackathonAnnouncement> {
  const newItem: HackathonAnnouncement = {
    id: `ann_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: input.title.trim(),
    message: input.message.trim(),
    priority: input.priority || 'general',
    author: input.author?.trim() || 'Hackathon Admin',
    created_at: new Date().toISOString(),
  }

  const localItems = readLocalAnnouncements()
  localItems.unshift(newItem)
  writeLocalAnnouncements(localItems)

  if (!isLocalDevMode()) {
    try {
      const adminSupabase = createAdminClient()
      const { data, error } = await adminSupabase
        .from('hackathon_audit_logs')
        .insert({
          action: ANNOUNCEMENT_AUDIT_ACTION,
          actor: newItem.author,
          details: newItem as unknown as Json,
        })
        .select('id')
        .single()

      if (!error && data?.id) {
        newItem.id = data.id
      } else if (error) {
        console.warn('[Hackathon Announcements] Supabase insert error:', error.message)
      }
    } catch (err) {
      console.warn('[Hackathon Announcements] Supabase insert exception:', err)
    }
  }

  return newItem
}

export async function deleteHackathonAnnouncement(id: string): Promise<boolean> {
  const localItems = readLocalAnnouncements().filter((a) => a.id !== id)
  writeLocalAnnouncements(localItems)

  if (!isLocalDevMode()) {
    try {
      const adminSupabase = createAdminClient()
      const { error } = await adminSupabase
        .from('hackathon_audit_logs')
        .delete()
        .eq('id', id)
        .eq('action', ANNOUNCEMENT_AUDIT_ACTION)

      if (error) {
        console.warn('[Hackathon Announcements] Supabase delete error:', error.message)
      }
    } catch (err) {
      console.warn('[Hackathon Announcements] Supabase delete exception:', err)
    }
  }

  return true
}
