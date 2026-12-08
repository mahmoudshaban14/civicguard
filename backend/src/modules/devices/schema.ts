import { z } from 'zod';

// One reading as the CivicGuard Pulse firmware sends it (buildJson() in CivicGuard_Nabd.ino).
// A value the device could not measure arrives as null.
const measured = z.number().nullable();

export const deviceReadingSchema = z.object({
  deviceId: z.string().min(3).max(64),
  buildingId: z.string().min(1).max(64),
  seq: z.number().int().nonnegative(),
  uptimeS: z.number().int().nonnegative(),
  calibrating: z.boolean(),
  level: z.enum(['green', 'yellow', 'red']),
  reasons: z.array(z.string().max(32)).max(10),
  tilt: z.object({ deg: measured, rateDegPerHr: measured }),
  crack: z.object({ mm: measured, rateMmPerHr: measured }),
  pulse: z.object({ hz: measured, baselineHz: measured, dropPct: measured }),
  tempC: measured,
  humidity: measured,
  water: z.boolean().nullable(),
  piezoPerMin: z.number().int().nonnegative(),
  forecastHours: measured,
  rssi: z.number().int(),
});

export type DeviceReading = z.infer<typeof deviceReadingSchema>;
