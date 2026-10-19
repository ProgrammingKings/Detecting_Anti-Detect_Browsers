import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { once } from 'node:events';
import { MODULES } from '../tools/shared.mjs';
import { makeServer } from '../tools/server.mjs';

const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
async function launch(t,dir) {
  const server=makeServer(dir?{detectorDir:dir}:{});server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>new Promise(resolve=>{server.closeAllConnections();server.close(resolve);}));
  const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
  const page=await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(()=>window.__BROWSER_RESEARCH_RESULT__,null,{timeout:30000});
  return {page,observation:await page.evaluate(()=>window.__BROWSER_RESEARCH_RESULT__)};
}
test('real browser: untouched kit is explicitly incomplete',async t=>{
  const {page,observation}=await launch(t);
  assert.equal(observation.status,'incomplete');assert.equal(Object.keys(observation.results).length,6);
  assert.equal(observation.results.octo.placeholder,true);
  assert.equal(await page.locator('#results tr').count(),6);
  assert.equal(observation.context,undefined);
});
test('real browser: exceptions, wrong types and timeouts stay visible',async t=>{
  const dir=await mkdtemp(resolve(tmpdir(),'browser-kit-fixture-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  for(const m of MODULES) await writeFile(resolve(dir,m.file),`window.${m.fn} = () => false;`);
  await writeFile(resolve(dir,'octo.js'),'window.detect_octo = () => "false";');
  await writeFile(resolve(dir,'headless.js'),'window.detect_headless = () => { throw new Error("synthetic failure"); };');
  await writeFile(resolve(dir,'gologin.js'),'window.detect_gologin = () => new Promise(() => {});');
  const {observation}=await launch(t,dir);
  assert.equal(observation.status,'incomplete');assert.equal(observation.results.octo.error,'non_boolean_result');
  assert.equal(observation.results.headless.error,'synthetic failure');assert.equal(observation.results.gologin.error,'probe_timeout');
});
