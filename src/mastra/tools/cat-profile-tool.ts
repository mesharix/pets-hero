import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

// In-memory storage for cat profiles (replace with database in production)
const catProfiles: Map<string, CatProfile> = new Map();

interface CatProfile {
  id: string;
  name: string;
  breed: string;
  gender: 'male' | 'female';
  age: string;
  weight?: string;
  color?: string;
  healthNotes?: string;
  vaccinations?: string[];
  createdAt: string;
  updatedAt: string;
}

export const saveCatProfileTool = createTool({
  id: 'save-cat-profile',
  description: 'حفظ بيانات القط - Save cat profile information (breed, age, gender, health info)',
  inputSchema: z.object({
    name: z.string().describe('اسم القط - Name of the cat'),
    breed: z.string().describe('سلالة القط - Breed of the cat (e.g., شيرازي، سيامي، بريتش شورت هير)'),
    gender: z.enum(['male', 'female']).describe('جنس القط - Gender (male=ذكر, female=أنثى)'),
    age: z.string().describe('عمر القط - Age of the cat (e.g., 3 أشهر، سنتين)'),
    weight: z.string().optional().describe('وزن القط - Weight of the cat'),
    color: z.string().optional().describe('لون القط - Color/pattern of the cat'),
    healthNotes: z.string().optional().describe('ملاحظات صحية - Health notes'),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    profileId: z.string(),
    message: z.string(),
  }),
  execute: async (context) => {
    const { name, breed, gender, age, weight, color, healthNotes } = context;

    const profileId = `cat_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const now = new Date().toISOString();

    const profile: CatProfile = {
      id: profileId,
      name,
      breed,
      gender,
      age,
      weight,
      color,
      healthNotes,
      vaccinations: [],
      createdAt: now,
      updatedAt: now,
    };

    catProfiles.set(name.toLowerCase(), profile);

    const genderArabic = gender === 'male' ? 'ذكر' : 'أنثى';

    return {
      success: true,
      profileId,
      message: `تم حفظ بيانات القط ${name} بنجاح! السلالة: ${breed}، الجنس: ${genderArabic}، العمر: ${age}`,
    };
  },
});

export const getCatProfileTool = createTool({
  id: 'get-cat-profile',
  description: 'استرجاع بيانات القط - Get saved cat profile information',
  inputSchema: z.object({
    name: z.string().describe('اسم القط - Name of the cat'),
  }),
  outputSchema: z.object({
    found: z.boolean(),
    profile: z.object({
      name: z.string(),
      breed: z.string(),
      gender: z.string(),
      age: z.string(),
      weight: z.string().optional(),
      color: z.string().optional(),
      healthNotes: z.string().optional(),
      vaccinations: z.array(z.string()).optional(),
    }).optional(),
    message: z.string(),
  }),
  execute: async (context) => {
    const { name } = context;

    const profile = catProfiles.get(name.toLowerCase());

    if (!profile) {
      return {
        found: false,
        message: `لم يتم العثور على بيانات للقط ${name}`,
      };
    }

    const genderArabic = profile.gender === 'male' ? 'ذكر' : 'أنثى';

    return {
      found: true,
      profile: {
        name: profile.name,
        breed: profile.breed,
        gender: genderArabic,
        age: profile.age,
        weight: profile.weight,
        color: profile.color,
        healthNotes: profile.healthNotes,
        vaccinations: profile.vaccinations,
      },
      message: `تم العثور على بيانات القط ${profile.name}`,
    };
  },
});

export const updateCatProfileTool = createTool({
  id: 'update-cat-profile',
  description: 'تحديث بيانات القط - Update cat profile information',
  inputSchema: z.object({
    name: z.string().describe('اسم القط - Name of the cat'),
    age: z.string().optional().describe('العمر الجديد - New age'),
    weight: z.string().optional().describe('الوزن الجديد - New weight'),
    healthNotes: z.string().optional().describe('ملاحظات صحية جديدة - New health notes'),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    message: z.string(),
  }),
  execute: async (context) => {
    const { name, age, weight, healthNotes } = context;

    const profile = catProfiles.get(name.toLowerCase());

    if (!profile) {
      return {
        success: false,
        message: `لم يتم العثور على بيانات للقط ${name}. يرجى حفظ البيانات أولاً.`,
      };
    }

    if (age) profile.age = age;
    if (weight) profile.weight = weight;
    if (healthNotes) profile.healthNotes = healthNotes;
    profile.updatedAt = new Date().toISOString();

    catProfiles.set(name.toLowerCase(), profile);

    return {
      success: true,
      message: `تم تحديث بيانات القط ${name} بنجاح`,
    };
  },
});

export const addVaccinationTool = createTool({
  id: 'add-vaccination',
  description: 'إضافة تطعيم للقط - Add a vaccination record to the cat profile',
  inputSchema: z.object({
    catName: z.string().describe('اسم القط - Name of the cat'),
    vaccination: z.string().describe('اسم التطعيم - Name of vaccination'),
    date: z.string().describe('تاريخ التطعيم - Date of vaccination (YYYY-MM-DD)'),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    message: z.string(),
  }),
  execute: async (context) => {
    const { catName, vaccination, date } = context;

    const profile = catProfiles.get(catName.toLowerCase());

    if (!profile) {
      return {
        success: false,
        message: `لم يتم العثور على بيانات للقط ${catName}. يرجى حفظ البيانات أولاً.`,
      };
    }

    const vaccinationRecord = `${vaccination} - ${date}`;
    profile.vaccinations = profile.vaccinations || [];
    profile.vaccinations.push(vaccinationRecord);
    profile.updatedAt = new Date().toISOString();

    catProfiles.set(catName.toLowerCase(), profile);

    return {
      success: true,
      message: `تم إضافة تطعيم "${vaccination}" للقط ${catName} بتاريخ ${date}`,
    };
  },
});
