import { z } from 'zod';

export const createRoomBookingSchema = z.object({
  roomId: z.string().uuid(),
  purpose: z.string().min(3).max(255),
  startTime: z.string().datetime({ message: 'startTime must be valid ISO 8601 datetime' }),
  endTime: z.string().datetime({ message: 'endTime must be valid ISO 8601 datetime' }),
  attendeesCount: z.number().int().min(1).max(5000).optional(),
});

export type CreateRoomBookingDto = z.infer<typeof createRoomBookingSchema>;

export const reviewRoomBookingSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  rejectionReason: z.string().max(255).optional(),
});

export type ReviewRoomBookingDto = z.infer<typeof reviewRoomBookingSchema>;

export const bookingCalendarQuerySchema = z.object({
  roomId: z.string().uuid().optional(),
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'ALL']).optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

export type BookingCalendarQueryDto = z.infer<typeof bookingCalendarQuerySchema>;
