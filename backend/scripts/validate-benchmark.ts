import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import vm from 'node:vm';
import { transformSync } from 'esbuild';
import assert from 'node:assert/strict';

const root=join(__dirname,'..','evaluation');
const dataset=process.argv[2]||'v3';
const fixtures=JSON.parse(readFileSync(join(root,'fixtures',`${dataset}.json`),'utf8')).fixtures as any[];
const labels=JSON.parse(readFileSync(join(root,'labels',`${dataset}.json`),'utf8')).labels as any[];
const counts:Record<string,number>={};let basePassed=0,bugCaught=0,harmlessPassed=0;
function runFixture(snapshot:Record<string,string>,testPath:string){
  const cache=new Map<string,any>();
  const load=(path:string):any=>{
    if(cache.has(path)) return cache.get(path);
    const source=snapshot[path];if(source===undefined) throw new Error(`Missing ${path}`);
    const output=transformSync(source,{loader:'ts',format:'cjs',target:'es2022'}).code;
    const module={exports:{} as any};cache.set(path,module.exports);
    const requireLocal=(relative:string)=>{if(!relative.startsWith('.')) throw new Error('External import forbidden in fixture');const resolved=posix.normalize(posix.join(posix.dirname(path),relative))+'.ts';return load(resolved)};
    const expect=(actual:any)=>({toEqual:(expected:any)=>assert.equal(JSON.stringify(actual),JSON.stringify(expected)),toContain:(expected:string)=>assert.ok(String(actual).includes(expected)),toBe:(expected:any)=>assert.equal(actual,expected)});
    const test=(_name:string,fn:()=>void)=>fn();
    vm.runInNewContext('(function(require,module,exports,expect,test,Math,Number,Date,String,Boolean){'+output+'})',{},{timeout:1000})(requireLocal,module,module.exports,expect,test,Math,Number,Date,String,Boolean);
    cache.set(path,module.exports);return module.exports;
  };
  load(testPath);
}
for(const fixture of fixtures){
  const label=labels.find(x=>x.id===fixture.id);assert.ok(label);
  counts[fixture.category]=(counts[fixture.category]||0)+1;
  assert.equal(fixture.changedFiles.length,1);
  for(const finding of label.expectedFindings){assert.ok(fixture.snapshot[finding.changedFile]);assert.ok(fixture.snapshot[finding.supportingFile]);assert.ok(fixture.snapshot[finding.changedFile].split('\n')[finding.changedLine-1]);}
  for(const path of label.supportingFiles) assert.ok(fixture.snapshot[path]);
  const testPath=`tests/${posix.basename(fixture.changedFiles[0],'.ts')}.test.ts`;
  runFixture(fixture.snapshot,testPath);basePassed++;
  if(label.hasExecutableBehaviorTest){
    const changed={...fixture.snapshot};const additions=fixture.diff.split('\n').filter((line:string)=>line.startsWith('+')&&!line.startsWith('+++'));
    assert.equal(additions.length,1);
    changed[fixture.changedFiles[0]]=changed[fixture.changedFiles[0]].split('\n').map((line:string,index:number)=>index===2?additions[0].slice(1):line).join('\n');
    let failed=false;try{runFixture(changed,testPath)}catch{failed=true;}
    if(label.expectedFindings.length){assert.ok(failed,`${fixture.id} did not fail its behavior test`);bugCaught++;}
    else {assert.equal(failed,false,`${fixture.id} harmless change broke its behavior test`);harmlessPassed++;}
  }
}
assert.equal(fixtures.length,labels.length);
console.log(JSON.stringify({fixtures:fixtures.length,baseTestsPassed:basePassed,executableBugTestsCaught:bugCaught,harmlessBehaviorTestsPassed:harmlessPassed,categories:counts}));
