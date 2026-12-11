import sharp from 'sharp';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Android's adaptive foreground is 108dp; the mark fits its central 66dp safe zone.
const scale = 0.66;
export async function generateAndroidIcons() {
  const source = await readFile('public/icon.svg', 'utf8');
  const paths = [...source.matchAll(/<path\b[^>]*>/g)].map(([tag]) => ({
    data: tag.match(/\bd="([^"]+)"/)?.[1],
    fill: tag.match(/\bfill="([^"]+)"/)?.[1],
  }));
  const background = source.match(/<rect\b[^>]*\bfill="([^"]+)"/)?.[1];
  if (!source.includes('viewBox="0 0 512 512"') || !background ||
      paths.length !== 2 || paths.some((p) => !p.data || !p.fill))
    throw Error('El icono oficial cambió de estructura; revisa la adaptación para Android.');
  const res = 'android/app/src/main/res';
  const vector = (monochrome) => `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="512" android:viewportHeight="512">
    <group android:pivotX="256" android:pivotY="256" android:scaleX="${scale}" android:scaleY="${scale}">
${monochrome
    ? `        <path android:fillColor="#FFFFFFFF" android:fillType="evenOdd" android:pathData="${paths.map((p) => p.data).join(' ')}"/>`
    : paths.map((p) => `        <path android:fillColor="${p.fill}" android:pathData="${p.data}"/>`).join('\n')}
    </group>
</vector>
`;
  await mkdir(`${res}/drawable-v24`, { recursive: true });
  await writeFile(`${res}/drawable-v24/ic_launcher_foreground.xml`, vector(false));
  await writeFile(`${res}/drawable-v24/ic_launcher_monochrome.xml`, vector(true));
  await writeFile(`${res}/values/ic_launcher_background.xml`,
    `<?xml version="1.0" encoding="utf-8"?><resources><color name="ic_launcher_background">${background}</color></resources>\n`);
  await writeFile(`${res}/drawable/ic_launcher_background.xml`,
    `<?xml version="1.0" encoding="utf-8"?><shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle"><solid android:color="${background}"/></shape>\n`);
  const pathSvg = paths.map((p) => `<path fill="${p.fill}" d="${p.data}"/>`).join('');
  const foreground = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><g transform="translate(256 256) scale(${scale}) translate(-256 -256)">${pathSvg}</g></svg>`);
  const round = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><circle cx="256" cy="256" r="256" fill="${background}"/>${pathSvg}</svg>`);
  for (const [density, legacySize, foregroundSize] of [
    ['mdpi', 48, 108], ['hdpi', 72, 162], ['xhdpi', 96, 216],
    ['xxhdpi', 144, 324], ['xxxhdpi', 192, 432],
  ]) {
    const dir = `${res}/mipmap-${density}`;
    await mkdir(dir, { recursive: true });
    await sharp(Buffer.from(source)).resize(legacySize, legacySize).png().toFile(`${dir}/ic_launcher.png`);
    await sharp(round).resize(legacySize, legacySize).png().toFile(`${dir}/ic_launcher_round.png`);
    await sharp(foreground).resize(foregroundSize, foregroundSize).png().toFile(`${dir}/ic_launcher_foreground.png`);
  }
  const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@drawable/ic_launcher_foreground"/>
    <monochrome android:drawable="@drawable/ic_launcher_monochrome"/>
</adaptive-icon>
`;
  await mkdir(`${res}/mipmap-anydpi-v26`, { recursive: true });
  for (const name of ['ic_launcher', 'ic_launcher_round'])
    await writeFile(`${res}/mipmap-anydpi-v26/${name}.xml`, adaptive);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await generateAndroidIcons();
  console.log('Iconos Android oficiales: adaptativo, circular, temático y cinco densidades.');
}
