import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { ROOT, args, assertOptions } from './shared.mjs';
import { inspect } from './validate.mjs';
try {
  const options=args(); assertOptions(options,['assessment']);
  const check=await inspect(resolve(ROOT,'detectors'),!options.assessment);
  if (!check.ok) throw new Error(check.errors.join('\n'));
  const folder=resolve(ROOT,'dist',`${options.assessment?'assessment':'review'}-${Date.now()}`);
  await mkdir(resolve(folder,'detectors'),{recursive:true});
  for(const file of check.files) await copyFile(resolve(ROOT,'detectors',file.file),resolve(folder,'detectors',file.file));
  await writeFile(resolve(folder,'manifest.json'),JSON.stringify(check,null,2));
  console.log(`Exported to ${folder}. Only the six files inside detectors/ belong in the final detector payload.`);
  console.log('Export is not certification: final lint, prohibited-method review and independent evaluation are still required.');
} catch(error){console.error(error.message);process.exitCode=1;}
