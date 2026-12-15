import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const rollbackMetadata = {
  en: {
    file: 'manifest.webmanifest',
    name: 'Pendulum Lab',
    description: 'Offline-capable nonlinear dynamics laboratory with validated numerical evidence.',
    shortcuts: [
      { name: 'Open simulator', short_name: 'Simulator', url: './?audience=beginner&tab=lab' },
      { name: 'Open research workspace', short_name: 'Research', url: './?audience=research&tab=research' }
    ]
  },
  ko: {
    file: 'manifest.ko.webmanifest',
    name: 'Pendulum Lab 비선형 동역학 실험실',
    description: '검증된 수치 근거와 오프라인 실행을 지원하는 비선형 동역학 실험실입니다.',
    shortcuts: [
      { name: '시뮬레이터 열기', short_name: '시뮬레이터', url: './?audience=beginner&tab=lab&lang=ko' },
      { name: '연구 작업공간 열기', short_name: '연구', url: './?audience=research&tab=research&lang=ko' }
    ]
  }
};

export async function writeRollbackPwaManifests(outputDirectory: string): Promise<void> {
  await Promise.all(
    Object.values(rollbackMetadata).map(async ({ file, name, description, shortcuts }) => {
      const path = resolve(outputDirectory, file);
      const manifest = JSON.parse(await readFile(path, 'utf8')) as {
        shortcuts: Array<{ icons: unknown[] }>;
      };
      const rollback = {
        ...manifest,
        name,
        description,
        shortcuts: shortcuts.map((shortcut, index) => ({ ...shortcut, icons: manifest.shortcuts[index]!.icons }))
      };
      await writeFile(path, `${JSON.stringify(rollback, null, 2)}\n`, 'utf8');
    })
  );
}
