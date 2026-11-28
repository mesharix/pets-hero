import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { getCalendarService, CalendarEvent } from '../../services/google-calendar.js';

// In-memory storage for appointments (fallback if Google Calendar not authenticated)
const appointments: Map<string, Appointment[]> = new Map();

interface Appointment {
  id: string;
  catName: string;
  type: string;
  date: string;
  time: string;
  notes?: string;
  createdAt: string;
  googleEventId?: string;
}

export const scheduleAppointmentTool = createTool({
  id: 'schedule-appointment',
  description: 'جدولة موعد جديد للقط - Schedule a new appointment for the cat (vet visit, vaccination, grooming, etc.)',
  inputSchema: z.object({
    catName: z.string().describe('اسم القط - Name of the cat'),
    type: z.enum([
      'vet_visit',        // زيارة البيطري
      'vaccination',      // تطعيم
      'grooming',         // تمشيط واستحمام
      'nail_trimming',    // تقليم الأظافر
      'checkup',          // فحص دوري
      'other'             // أخرى
    ]).describe('نوع الموعد - Type of appointment'),
    date: z.string().describe('التاريخ بصيغة YYYY-MM-DD - Date in YYYY-MM-DD format'),
    time: z.string().describe('الوقت بصيغة HH:MM - Time in HH:MM format'),
    notes: z.string().optional().describe('ملاحظات إضافية - Additional notes'),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    appointmentId: z.string(),
    message: z.string(),
  }),
  execute: async (context) => {
    const { catName, type, date, time, notes } = context;

    const appointmentId = `apt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const typeNames: Record<string, string> = {
      'vet_visit': 'زيارة البيطري',
      'vaccination': 'تطعيم',
      'grooming': 'تمشيط واستحمام',
      'nail_trimming': 'تقليم الأظافر',
      'checkup': 'فحص دوري',
      'other': 'موعد آخر',
    };

    const appointment: Appointment = {
      id: appointmentId,
      catName,
      type,
      date,
      time,
      notes,
      createdAt: new Date().toISOString(),
    };

    // Try to create Google Calendar event
    try {
      const calendarService = getCalendarService();

      if (calendarService.isAuthenticated()) {
        // Create date-time for start (1 hour duration)
        const startDateTime = new Date(`${date}T${time}:00`);
        const endDateTime = new Date(startDateTime.getTime() + 60 * 60 * 1000);

        const calendarEvent: CalendarEvent = {
          summary: `${typeNames[type]} - ${catName}`,
          description: notes || `موعد ${typeNames[type]} للقط ${catName}`,
          start: {
            dateTime: startDateTime.toISOString(),
            timeZone: 'Asia/Riyadh',
          },
          end: {
            dateTime: endDateTime.toISOString(),
            timeZone: 'Asia/Riyadh',
          },
        };

        const googleEvent = await calendarService.createEvent(calendarEvent);
        appointment.googleEventId = googleEvent.id;

        // Also save to in-memory as backup
        const catAppointments = appointments.get(catName) || [];
        catAppointments.push(appointment);
        appointments.set(catName, catAppointments);

        return {
          success: true,
          appointmentId,
          message: `✅ تم جدولة ${typeNames[type]} للقط ${catName} في ${date} الساعة ${time} وإضافته لتقويم جوجل`,
        };
      } else {
        // Fallback to in-memory storage
        const catAppointments = appointments.get(catName) || [];
        catAppointments.push(appointment);
        appointments.set(catName, catAppointments);

        return {
          success: true,
          appointmentId,
          message: `⚠️ تم جدولة ${typeNames[type]} للقط ${catName} في ${date} الساعة ${time} (في التطبيق فقط - يرجى ربط تقويم جوجل)`,
        };
      }
    } catch (error: any) {
      console.error('Error creating Google Calendar event:', error);

      // Fallback to in-memory storage
      const catAppointments = appointments.get(catName) || [];
      catAppointments.push(appointment);
      appointments.set(catName, catAppointments);

      return {
        success: true,
        appointmentId,
        message: `⚠️ تم جدولة ${typeNames[type]} للقط ${catName} في ${date} الساعة ${time} (خطأ في تقويم جوجل: ${error.message})`,
      };
    }
  },
});

export const getAppointmentsTool = createTool({
  id: 'get-appointments',
  description: 'عرض المواعيد المجدولة للقط - Get scheduled appointments for a cat',
  inputSchema: z.object({
    catName: z.string().describe('اسم القط - Name of the cat'),
  }),
  outputSchema: z.object({
    appointments: z.array(z.object({
      id: z.string(),
      type: z.string(),
      date: z.string(),
      time: z.string(),
      notes: z.string().optional(),
    })),
    message: z.string(),
  }),
  execute: async (context) => {
    const { catName } = context;

    const catAppointments = appointments.get(catName) || [];

    if (catAppointments.length === 0) {
      return {
        appointments: [],
        message: `لا توجد مواعيد مجدولة للقط ${catName}`,
      };
    }

    const typeNames: Record<string, string> = {
      'vet_visit': 'زيارة البيطري',
      'vaccination': 'تطعيم',
      'grooming': 'تمشيط واستحمام',
      'nail_trimming': 'تقليم الأظافر',
      'checkup': 'فحص دوري',
      'other': 'موعد آخر',
    };

    return {
      appointments: catAppointments.map(apt => ({
        id: apt.id,
        type: typeNames[apt.type] || apt.type,
        date: apt.date,
        time: apt.time,
        notes: apt.notes,
      })),
      message: `تم العثور على ${catAppointments.length} موعد/مواعيد للقط ${catName}`,
    };
  },
});

export const cancelAppointmentTool = createTool({
  id: 'cancel-appointment',
  description: 'إلغاء موعد مجدول - Cancel a scheduled appointment',
  inputSchema: z.object({
    catName: z.string().describe('اسم القط - Name of the cat'),
    appointmentId: z.string().describe('رقم الموعد - Appointment ID'),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    message: z.string(),
  }),
  execute: async (context) => {
    const { catName, appointmentId } = context;

    const catAppointments = appointments.get(catName) || [];
    const index = catAppointments.findIndex(apt => apt.id === appointmentId);

    if (index === -1) {
      return {
        success: false,
        message: `لم يتم العثور على الموعد ${appointmentId}`,
      };
    }

    const appointment = catAppointments[index];

    // Try to delete from Google Calendar if it has a googleEventId
    if (appointment.googleEventId) {
      try {
        const calendarService = getCalendarService();
        if (calendarService.isAuthenticated()) {
          await calendarService.deleteEvent(appointment.googleEventId);
        }
      } catch (error) {
        console.error('Error deleting from Google Calendar:', error);
      }
    }

    catAppointments.splice(index, 1);
    appointments.set(catName, catAppointments);

    return {
      success: true,
      message: `تم إلغاء الموعد بنجاح`,
    };
  },
});
