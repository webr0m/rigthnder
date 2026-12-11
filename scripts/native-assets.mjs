import sharp from 'sharp';
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { generateAndroidIcons } from './android-icons.mjs';
const icon = await readFile('public/icon.svg');
await mkdir('public/icons', { recursive: true });
for (const size of [192, 512])
  await sharp(icon).resize(size, size).png().toFile(`public/icons/icon-${size}.png`);
await sharp(icon)
  .resize(1024, 1024)
  .flatten({ background: '#0d0d11' })
  .png()
  .toFile('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png');
await generateAndroidIcons();
const mark = await sharp(icon).resize(310, 310).png().toBuffer();
const splash = await sharp({
  create: { width: 2732, height: 2732, channels: 4, background: '#0d0d11' },
})
  .composite([{ input: mark, gravity: 'centre' }])
  .png()
  .toBuffer();
for (const name of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png'])
  await writeFile(`ios/App/App/Assets.xcassets/Splash.imageset/${name}`, splash);
for (const dir of await readdir('android/app/src/main/res')) {
  if (!dir.startsWith('drawable')) continue;
  const file = `android/app/src/main/res/${dir}/splash.png`;
  try {
    const previous = await readFile(file);
    const meta = await sharp(previous).metadata();
    await writeFile(
      file,
      await sharp(splash).resize(meta.width, meta.height, { fit: 'cover' }).png().toBuffer(),
    );
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}
console.log('Iconos OnlyFachos creados para web, Android e iOS.');
