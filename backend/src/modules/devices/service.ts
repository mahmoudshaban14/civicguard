import crypto from 'node:crypto';
import { getSupabaseAdmin } from '../../db/client.js';
import { AppError } from '../../middleware/error-handler.js';
import type { DeviceReading } from './schema.js';

// Inactive category created by migration 20261208120000_civicguard_pulse_devices.sql
const SENSOR_CATEGORY_ID = 'structural-sensor-alert';
const CLOSED_STATUSES = '(resolved,rejected,duplicate,invalid)';

type Level = 'green' | 'yellow' | 'red';

export type DeviceRow = {
  id: string;
  device_id: string;
  name: string;
  building_id: string;
  key_hash: string;
  reporter_id: string;
  latitude: number;
  longitude: number;
  area_name: string | null;
  active: boolean;
  last_level: Level;
};

type OpenedReport = { id: string; report_code: string | null };

const REASONS: Record<string, { en: string; ar: string }> = {
  tilt: { en: 'tilt', ar: 'ميل المبنى' },
  tilt_rate: { en: 'tilt speed', ar: 'سرعة الميل' },
  crack: { en: 'crack width', ar: 'اتساع الشرخ' },
  crack_rate: { en: 'crack growth speed', ar: 'سرعة اتساع الشرخ' },
  pulse: { en: 'natural frequency change', ar: 'تغيّر نبض المبنى' },
  piezo: { en: 'repeated knocks', ar: 'خبطات متكررة' },
  water: { en: 'water', ar: 'وجود مياه' },
  sudden: { en: 'sudden change', ar: 'تغيّر مفاجئ' },
  accelerating: { en: 'accelerating change', ar: 'تسارع التغيّر' },
  persistent: { en: 'persistent alarm', ar: 'استمرار الخطر' },
};

function sha256(text: string): Buffer {
  return crypto.createHash('sha256').update(text, 'utf8').digest();
}

// Devices sign in with x-device-id and x-device-key. The key is compared with
// the SHA-256 hash stored in public.devices; the key itself is never stored.
// Unknown device, inactive device and wrong key all get the same answer.
export async function authenticateDevice(
  deviceId: string | undefined,
  key: string | undefined,
): Promise<DeviceRow> {
  if (!deviceId || !key) {
    throw new AppError(401, 'DEVICE_UNAUTHORIZED', 'Missing device credentials');
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('devices')
    .select(
      'id, device_id, name, building_id, key_hash, reporter_id, latitude, longitude, area_name, active, last_level',
    )
    .eq('device_id', deviceId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load device: ${error.message}`);
  }

  const device = data as DeviceRow | null;
  const given = sha256(key);
  const stored = device ? Buffer.from(device.key_hash, 'hex') : Buffer.alloc(given.length);
  const keyMatches = stored.length === given.length && crypto.timingSafeEqual(stored, given);

  if (!device || !device.active || !keyMatches) {
    throw new AppError(401, 'DEVICE_UNAUTHORIZED', 'Unknown device or wrong key');
  }

  return device;
}

// Stores the reading. When the box turns RED (and is not calibrating) it opens
// one Critical report for Building Safety. The sensor never closes a report:
// staff resolve it in the dashboard, and the next RED after that opens a new one.
export async function recordReading(device: DeviceRow, reading: DeviceReading) {
  const supabase = getSupabaseAdmin();

  const { error: readingError } = await supabase.from('device_readings').insert({
    device_id: device.id,
    level: reading.level,
    calibrating: reading.calibrating,
    reasons: reading.reasons,
    payload: reading,
  });

  if (readingError) {
    throw new Error(`Failed to store device reading: ${readingError.message}`);
  }

  let report: OpenedReport | null = null;
  const turnedRed = !reading.calibrating && reading.level === 'red' && device.last_level !== 'red';
  if (turnedRed) {
    report = await openSensorReport(device, reading);
  }

  // Updated after the report, so a failed report is retried on the next RED reading
  const { error: updateError } = await supabase
    .from('devices')
    .update({
      last_level: reading.calibrating ? device.last_level : reading.level,
      last_seen_at: new Date().toISOString(),
    })
    .eq('id', device.id);

  if (updateError) {
    throw new Error(`Failed to update device: ${updateError.message}`);
  }

  return { level: reading.level, report_code: report?.report_code ?? null };
}

async function openSensorReport(device: DeviceRow, reading: DeviceReading): Promise<OpenedReport | null> {
  const supabase = getSupabaseAdmin();

  const { data: category, error: categoryError } = await supabase
    .from('categories')
    .select('id, label, department, department_id, severity_reason')
    .eq('id', SENSOR_CATEGORY_ID)
    .maybeSingle();

  if (categoryError) {
    throw new Error(`Failed to load sensor category: ${categoryError.message}`);
  }
  if (!category) {
    throw new Error(`Category '${SENSOR_CATEGORY_ID}' is missing: apply the devices migration first`);
  }

  const { data, error } = await supabase
    .from('reports')
    .insert({
      user_id: device.reporter_id,
      device_id: device.id,
      category_id: category.id,
      category: category.label,
      department: category.department,
      assigned_department_id: category.department_id,
      severity: 'Critical',
      status: 'submitted',
      status_note: `Automatic alert from CivicGuard Pulse device ${device.device_id}`,
      description: describeAlert(device, reading),
      explanation: category.severity_reason,
      latitude: device.latitude,
      longitude: device.longitude,
      area_name: device.area_name,
      requires_manual_review: false,
    })
    .select('id, report_code')
    .single();

  if (error) {
    // 23505 = this box already has an open sensor report (reports_one_open_sensor_alert_idx)
    if (error.code === '23505') {
      const { data: open } = await supabase
        .from('reports')
        .select('id, report_code')
        .eq('device_id', device.id)
        .not('status', 'in', CLOSED_STATUSES)
        .limit(1)
        .maybeSingle();
      return (open as OpenedReport | null) ?? null;
    }
    throw new Error(`Failed to create sensor report: ${error.message}`);
  }

  return data as OpenedReport;
}

function value(v: number | null, unit: string, decimals = 1): string {
  return v === null ? 'not measured' : `${v.toFixed(decimals)}${unit}`;
}

function describeAlert(device: DeviceRow, r: DeviceReading): string {
  const en = r.reasons.map((x) => REASONS[x]?.en ?? x).join(', ') || 'danger level';
  const ar = r.reasons.map((x) => REASONS[x]?.ar ?? x).join('، ') || 'مستوى خطر';

  return (
    `CivicGuard Pulse danger alert, building ${device.building_id} (device ${device.device_id}). ` +
    `Reasons: ${en}. Crack change ${value(r.crack.mm, ' mm', 2)}, tilt change ${value(r.tilt.deg, '°', 2)}, ` +
    `frequency drop ${value(r.pulse.dropPct, '%')}, knocks ${r.piezoPerMin}/min, temperature ${value(r.tempC, ' °C')}. ` +
    `Needs urgent inspection by Building Safety.\n` +
    `تنبيه خطر من جهاز CivicGuard Pulse في المبنى ${device.building_id}: ${ar}. ` +
    `يحتاج فحصًا عاجلًا من إدارة سلامة المباني.`
  );
}
