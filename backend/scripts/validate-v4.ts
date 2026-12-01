import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { chunkSource } from '../src/services/rag.service';

const root=join(__dirname,'..','evaluation');
const fixtures=JSON.parse(readFileSync(join(root,'fixtures','v4.json'),'utf8')).fixtures as any[];
const labels=JSON.parse(readFileSync(join(root,'labels','v4.json'),'utf8')).labels as any[];
const byId=new Map(labels.map(x=>[x.id,x]));
assert.equal(fixtures.length,8);
assert.equal(new Set(fixtures.map(x=>x.id)).size,fixtures.length);
let multiFile=0,buggy=0,harmless=0;
for(const fixture of fixtures){
  const label=byId.get(fixture.id);assert.ok(label,`${fixture.id} has no label`);
  assert.equal(fixture.split,'untouched_v4');
  assert.equal(fixture.changedFiles.length,new Set(fixture.changedFiles).size);
  if(fixture.changedFiles.length>1)multiFile++;
  const sections=fixture.diff.split(/(?=^diff --git )/m).filter(Boolean);
  assert.equal(sections.length,fixture.changedFiles.length,`${fixture.id} diff section count`);
  for(const section of sections){
    const path=section.match(/^\+\+\+ b\/(.+)$/m)?.[1];assert.ok(path && fixture.changedFiles.includes(path));
    const line=Number(section.match(/^@@ -\d+,\d+ \+(\d+),\d+ @@/m)?.[1]);
    assert.ok(Number.isInteger(line)&&line>=1);
    const oldLine=section.split('\n').find(x=>x.startsWith('-')&&!x.startsWith('---'))?.slice(1);
    assert.equal(fixture.snapshot[path].split('\n')[line-1],oldLine,`${fixture.id} base line mismatch`);
    assert.ok(section.split('\n').some(x=>x.startsWith('+')&&!x.startsWith('+++')));
  }
  for(const path of label.supportingFiles){assert.ok(fixture.snapshot[path],`${fixture.id} missing support ${path}`);assert.ok(chunkSource(path,fixture.snapshot[path]).length,`${fixture.id} support excluded ${path}`);}
  for(const finding of label.expectedFindings){
    assert.ok(fixture.changedFiles.includes(finding.changedFile));
    assert.ok(label.supportingFiles.includes(finding.supportingFile));
    assert.ok(finding.changedLine>=1&&finding.changedLine<=fixture.snapshot[finding.changedFile].split('\n').length);
  }
  if(label.expectedFindings.length)buggy++;else {harmless++;assert.equal(label.expectedOutcome,'No actionable finding');}
  const snapshotText=Object.values(fixture.snapshot).join('\n');
  assert.ok(!snapshotText.includes(label.expectedOutcome),`${fixture.id} outcome leaked into snapshot`);
}
console.log(JSON.stringify({fixtures:fixtures.length,buggy,harmless,multiFile,structuralLabelsValidated:true,executableBehaviorValidated:false}));
