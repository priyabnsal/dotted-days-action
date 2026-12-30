import { appendFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { dayIn, fetchMonth, pickMonth } from './contributions.mjs';
import { draw } from './page.mjs';

const input = (name) => (process.env[`INPUT_${name.toUpperCase()}`] ?? '').trim();

try {
  const timezone = input('timezone') || 'UTC';
  const today = dayIn(timezone)(new Date());
  const month = pickMonth(input('month') || 'current', today);
  const root = path.resolve(process.env.GITHUB_WORKSPACE || '.');
  const file = path.resolve(root, input('path') || 'dotted-days.svg');
  if (!file.startsWith(root + path.sep)) throw new Error('`path` must be inside the repository.');
  const marks = await fetchMonth({ username: input('username'), month, timezone, token: input('token') });
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, draw({ ...marks, month, today }));
  const saved = path.relative(root, file).replaceAll(path.sep, '/');
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `path=${saved}\n`);
  console.log(`Drew ${month} for ${marks.username} in ${saved}`);
} catch (error) {
  console.log(`::error::${String(error.message).replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A')}`);
  process.exitCode = 1;
}
