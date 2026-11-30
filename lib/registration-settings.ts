import fs from 'fs'
import path from 'path'
import { createAdminClient } from '@/lib/supabase/admin'
import { isLocalDevMode } from '@/lib/supabase/local-db'
import type { Json } from '@/types/database.types'

export type RegistrationKey = 'attendee_open' | 'hackathon_open' | 'exhibitor_open'

export interface RegistrationSettings {
  attendee_open: boolean
  hackathon_open: boolean
  exhibitor_open: boolean
  updated_at: string
}

const SETTINGS_AUDIT_ACTION = 'registration_settings_updated'

const DEFAULT_SETTINGS: RegistrationSettings = {
  attendee_open: true,
  hackathon_open: true,
  exhibitor_open: true,
  updated_at: new Date().toISOString(),
}

function getSettingsFilePath(): string {
  return path.join(process.cwd(), '.data', 'registration-settings.json')
}

function normalizeSettings(raw: Partial<RegistrationSettings> | null | undefined): RegistrationSettings {
  return {
    attendee_open: raw?.attendee_open !== false,
    hackathon_open: raw?.hackathon_open !== false,
    exhibitor_open: raw?.exhibitor_open !== false,
    updated_at: typeof raw?.updated_at === 'string' && raw.updated_at ? raw.updated_at : new Date().toISOString(),
  }
}

function readLocalSettings(): RegistrationSettings {
  const filePath = getSettingsFilePath()
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf8')
      return normalizeSettings(JSON.parse(raw))
    }
  } catch (err) {
    console.warn('[Registration Settings] Failed to read local settings file, using defaults:', err)
  }
  return { ...DEFAULT_SETTINGS }
}

function writeLocalSettings(settings: RegistrationSettings): void {
  try {
    const filePath = getSettingsFilePath()
    const dir = path.dirname(filePath)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    fs.writeFileSync(filePath, JSON.stringify(settings, null, 2), 'utf8')
  } catch (err) {
    console.warn('[Registration Settings] Failed to persist local settings file:', err)
  }
}

export async function getRegistrationSettings(): Promise<RegistrationSettings> {
  if (!isLocalDevMode()) {
    try {
      const adminSupabase = createAdminClient()
      const { data, error } = await adminSupabase
        .from('hackathon_audit_logs')
        .select('details, created_at')
        .eq('action', SETTINGS_AUDIT_ACTION)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (!error && data?.details && typeof data.details === 'object') {
        const parsed = normalizeSettings(data.details as Partial<RegistrationSettings>)
        return parsed
      }
    } catch (err) {
      console.warn('[Registration Settings] Failed to read from Supabase, falling back to local file:', err)
    }
  }

  return readLocalSettings()
}

export async function updateRegistrationSetting(
  key: RegistrationKey,
  isOpen: boolean
): Promise<RegistrationSettings> {
  const current = await getRegistrationSettings()
  const updated: RegistrationSettings = {
    ...current,
    [key]: Boolean(isOpen),
    updated_at: new Date().toISOString(),
  }

  writeLocalSettings(updated)

  if (!isLocalDevMode()) {
    try {
      const adminSupabase = createAdminClient()
      const { error } = await adminSupabase
        .from('hackathon_audit_logs')
        .insert({
          action: SETTINGS_AUDIT_ACTION,
          actor: 'admin',
          details: updated as unknown as Json,
        })

      if (error) {
        console.warn('[Registration Settings] Failed to persist to Supabase:', error.message)
      }
    } catch (err) {
      console.warn('[Registration Settings] Supabase insert error:', err)
    }
  }

  return updated
}
