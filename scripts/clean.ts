import { rmSync } from 'node:fs';
import { GENERATED_DIRS } from '../src/utils/paths';

for (const dir of GENERATED_DIRS) {
  rmSync(dir, { recursive: true, force: true });
}
process.stdout.write(`Removed generated output: ${GENERATED_DIRS.join(', ')}\n`);
