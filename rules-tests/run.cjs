const {spawnSync}=require('node:child_process');
const path=require('node:path');
const cli=require.resolve('firebase-tools/lib/bin/firebase.js');
const result=spawnSync(process.execPath,[cli,'emulators:exec','--only','firestore','--project','demo-mzbotanicals','--config','firebase.rules-test.json','node --test rules-tests/rules.test.cjs'],{cwd:path.resolve(__dirname,'..'),stdio:'inherit',env:process.env});
process.exitCode=result.status??1;
