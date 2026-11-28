import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { mastra } from './src/mastra/index';
import * as fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const upload = multer({ dest: 'uploads/' });

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files from public directory
app.use(express.static(path.join(__dirname, 'public')));

// Serve the main page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index-ar.html'));
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', service: 'مستشار-العناية-بالقطط' });
});

// Vaccine schedule for Saudi Arabia
const vaccines = [
  { name: 'لقاح FVRCP (ثلاثي) - الجرعة الأولى', weeks: 8 },
  { name: 'لقاح FVRCP (ثلاثي) - الجرعة الثانية', weeks: 12 },
  { name: 'لقاح FVRCP (ثلاثي) - الجرعة الثالثة', weeks: 16 },
  { name: 'لقاح داء الكلب (إلزامي)', weeks: 16 },
  { name: 'لقاح اللوكيميا القططية (FeLV)', weeks: 20 },
  { name: 'الفحص البيطري السنوي', weeks: 52 },
];

// Helper function to calculate vaccine dates
function calculateVaccineDates(catAgeMonths: number) {
  const today = new Date();
  const catAgeInWeeks = catAgeMonths * 4.33;

  return vaccines.map((vaccine, index) => {
    const weeksUntilVaccine = vaccine.weeks - catAgeInWeeks;
    let appointmentDate = new Date(today);

    if (weeksUntilVaccine > 0) {
      // Future vaccine - schedule for the correct week
      appointmentDate.setDate(today.getDate() + Math.round(weeksUntilVaccine * 7));
    } else {
      // Past due - space out by index
      appointmentDate.setDate(today.getDate() + 7 + (index * 7));
    }

    return {
      ...vaccine,
      scheduledDate: appointmentDate.toISOString().split('T')[0],
      isPastDue: weeksUntilVaccine <= 0,
    };
  });
}

// Analyze cat image endpoint (matching old FastAPI endpoint)
app.post('/analyze', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: 'لم يتم رفع صورة',
        error_en: 'No image uploaded',
      });
    }

    const catAge = parseInt(req.body.catAge) || 3; // Default to 3 months if not provided
    const agent = mastra.getAgent('petshero');
    const imageBuffer = fs.readFileSync(req.file.path);
    const base64Image = imageBuffer.toString('base64');
    const mediaType = req.file.mimetype || 'image/jpeg';

    console.log('Processing image:', req.file.originalname, 'Cat age:', catAge, 'months');

    const result = await agent.generate([
      {
        role: 'user',
        content: [
          {
            type: 'image',
            image: `data:${mediaType};base64,${base64Image}`,
          },
          {
            type: 'text',
            text: `هذه صورة قطتي! ساعدني أعرف سلالتها.

أجب بشكل مختصر:
1. **السلالة**: اسم السلالة بالعربي والإنجليزي
2. **وصف قصير**: جملة واحدة عن مميزات هذه السلالة

ملاحظة: إذا كانت الصورة غير واضحة أو ليست لقط، قل ذلك.`,
          },
        ],
      },
    ]);

    // Clean up uploaded file
    fs.unlinkSync(req.file.path);

    // Calculate vaccine dates based on cat age
    const vaccinesWithDates = calculateVaccineDates(catAge);

    // Return response with calculated dates
    res.json({
      response: result.text,
      vaccines: vaccinesWithDates,
    });
  } catch (error: any) {
    console.error('Error analyzing image:', error);
    res.status(500).json({
      error: `خطأ في معالجة الصورة: ${error.message}`,
      error_en: `Error processing image: ${error.message}`,
    });
  }
});

// Chat endpoint for follow-up questions
app.post('/chat', async (req, res) => {
  try {
    const { message, context, history } = req.body;

    if (!message) {
      return res.status(400).json({
        error: 'الرسالة مطلوبة',
      });
    }

    const agent = mastra.getAgent('petshero');

    // Build conversation history with context
    const messages = [
      {
        role: 'system' as const,
        content: `أنت مستشار رعاية القطط. المستخدم لديه قط ${context.gender === 'male' ? 'ذكر' : 'أنثى'} عمره ${context.age} شهور. تم تحليل القط سابقاً: ${context.analysis}`,
      },
      ...(history || []).map((msg: any) => ({
        role: msg.role,
        content: msg.content,
      })),
    ];

    const result = await agent.generate(messages);

    res.json({
      response: result.text,
    });
  } catch (error: any) {
    console.error('Chat error:', error);
    res.status(500).json({
      error: error.message,
    });
  }
});

// Schedule appointment endpoint
app.post('/schedule-appointment', async (req, res) => {
  try {
    const { title, date, time, notes, catName } = req.body;

    if (!title || !date) {
      return res.status(400).json({
        success: false,
        error: 'العنوان والتاريخ مطلوبان',
      });
    }

    const agent = mastra.getAgent('petshero');

    // Map vaccine names to appointment types
    const appointmentType = title.includes('تطعيم') || title.includes('لقاح')
      ? 'vaccination'
      : title.includes('بيطري')
      ? 'vet_visit'
      : title.includes('تمشيط') || title.includes('استحمام')
      ? 'grooming'
      : 'checkup';

    // Call the agent with tool use enabled
    const result = await agent.generate(
      [
        {
          role: 'user',
          content: `يرجى جدولة موعد ${appointmentType === 'vaccination' ? 'تطعيم' : 'فحص'} للقط باسم "${catName || 'قطتي'}" في تاريخ ${date} الساعة ${time || '10:00'}. التفاصيل: ${title}${notes ? '. ملاحظات: ' + notes : ''}`,
        },
      ],
      {
        onStepFinish: (step: any) => {
          console.log('Scheduling step:', step);
        },
      }
    );

    console.log('Agent result:', result);

    res.json({
      success: true,
      message: 'تم جدولة الموعد بنجاح في التطبيق',
      appointment: { title, date, time, notes },
      note: 'تم حفظ الموعد في التطبيق. لإضافته لتقويم جوجل، يرجى إضافته يدوياً أو تفعيل التكامل مع جوجل.',
    });
  } catch (error: any) {
    console.error('Error scheduling appointment:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// Get appointments endpoint - helper function
async function handleGetAppointments(catName: string, res: any) {
  try {
    const agent = mastra.getAgent('petshero');

    const result = await agent.generate([
      {
        role: 'user',
        content: `أرني المواعيد المجدولة للقط ${catName}`,
      },
    ]);

    res.json({
      success: true,
      response: result.text,
    });
  } catch (error: any) {
    console.error('Error fetching appointments:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}

// Get appointments - with cat name
app.get('/appointments/:catName', async (req, res) => {
  await handleGetAppointments(req.params.catName, res);
});

// Get appointments - default cat name
app.get('/appointments', async (req, res) => {
  await handleGetAppointments('قطتي', res);
});

const PORT = process.env.PORT || 8000;
app.listen(PORT, () => {
  console.log(`🐱 مستشار العناية بالقطط`);
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Using OpenAI GPT-4o for image analysis`);
});
