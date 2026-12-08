import { Router } from 'express';
import { AppError } from '../../middleware/error-handler.js';
import { deviceReadingSchema } from './schema.js';
import { authenticateDevice, recordReading } from './service.js';

export const devicesRouter = Router();

// POST /v1/devices/readings
// Called by CivicGuard Pulse boxes, not by people. Headers: x-device-id, x-device-key.
// A RED reading opens a Critical report that appears in the admin dashboard.
devicesRouter.post('/readings', async (req, res, next) => {
  try {
    const device = await authenticateDevice(req.header('x-device-id'), req.header('x-device-key'));
    const reading = deviceReadingSchema.parse(req.body);

    if (reading.deviceId !== device.device_id) {
      throw new AppError(400, 'DEVICE_MISMATCH', 'deviceId in the body does not match x-device-id');
    }

    const result = await recordReading(device, reading);
    res.json({ ok: true, ...result });
  } catch (err) {
    next(err);
  }
});
