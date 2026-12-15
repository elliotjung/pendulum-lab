import { test } from '@playwright/test';

type VisualBaselineScope = 'legacy' | 'redesign';

/** Compare only on the matching native baseline scope. Keep other test assertions active. */
export async function compareVisualBaseline(
  scope: VisualBaselineScope,
  name: string,
  compare: (baselineName: string) => Promise<void> | void
): Promise<void> {
  const info = test.info();
  const project = info.project.name;
  const platform = process.platform;
  const matchingProject = project === 'chromium' || project === 'mobile-chrome';
  const matchingPlatform =
    platform === 'win32' || (scope === 'legacy' && (platform === 'linux' || platform === 'darwin'));
  if (!matchingProject || !matchingPlatform) {
    info.annotations.push({
      type: 'visual-baseline-unavailable',
      description: `${scope}/${project}/${platform}: ${name}`
    });
    return;
  }
  await compare(name);
}
