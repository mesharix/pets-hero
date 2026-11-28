import { mastra } from './src/mastra/index';
import * as fs from 'fs';
import * as path from 'path';

async function testAgent() {
  const agent = mastra.getAgent('petshero');

  // Read an image file
  const imagePath = process.argv[2];
  if (!imagePath) {
    console.error('Please provide an image path: npm run test-agent path/to/image.jpg');
    process.exit(1);
  }

  const imageBuffer = fs.readFileSync(imagePath);
  const base64Image = imageBuffer.toString('base64');
  const ext = path.extname(imagePath).toLowerCase();
  const mediaType = ext === '.png' ? 'image/png' : 'image/jpeg';

  console.log('Testing agent with image...\n');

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
          text: 'ذكر عمره شهرين',
        },
      ],
    },
  ]);

  console.log('Agent response:');
  console.log(result.text);
}

testAgent().catch(console.error);
