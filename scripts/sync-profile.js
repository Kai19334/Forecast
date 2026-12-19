import {readFileSync,writeFileSync} from 'node:fs';

// Keep the offline edition self-contained without introducing a bundler.
const file='profile/index.html';
const page=readFileSync(file,'utf8');
const code=['data','risk','execution','strategies','engine']
  .map(name=>readFileSync('src/'+name+'.js','utf8').replaceAll('\r\n','\n')
    .replace(/^import .*;$/gm,'').replace(/^export /gm,'')).join('\n');
const [head,body]=page.split('/* engine:start */');
const tail=body?.split('/* engine:end */')[1];
if(!tail) throw Error('Missing engine markers');
const updated=head+'/* engine:start */\n'+code+'\n/* engine:end */'+tail;
if(process.argv.includes('--check')){
  if(updated.replaceAll('\r\n','\n')!==page.replaceAll('\r\n','\n'))
    throw Error('Run node scripts/sync-profile.js and commit the offline edition');
} else writeFileSync(file,updated);
