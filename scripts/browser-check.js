// CI smoke test with the Chrome installed on GitHub's Ubuntu image.
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';

const page=readFileSync('profile/index.html','utf8');
const dir=mkdtempSync(join(tmpdir(),'forecast-view-'));
const target=join(dir,'check.html');
function checkPage(){
  const byId=id=>document.getElementById(id);
  function check(value,name){ if(!value) throw Error(name); }
  try{
    check(byId('active').textContent==='7.17%','initial return');
    check(byId('chart').querySelectorAll('path').length===8,'plot');
    for(let i=0;i<2;i++){
      check(document.documentElement.scrollWidth<=innerWidth+1,'overflow at '+innerWidth);
      byId('lang').click();
      check(document.documentElement.lang===(i?'en':'zh'),'language');
    }
    byId('fee').value=50;
    byId('fee').dispatchEvent(new Event('input'));
    check(byId('active').textContent==='-8.20%','sliders');
    byId('reset').click();
    check(byId('active').textContent==='7.17%','reset');
    document.body.dataset.result='ok-'+innerWidth;
  }catch(error){document.body.dataset.result='failure '+error.message;}
}
for(const width of [320,390,1440]){
  // A headless desktop window can silently clamp width to 500px.
  // Use an iframe to ensure the page receives the requested viewport.
  const inner=page.replace('</html>',()=>'<script>('+checkPage.toString()+')()</script></html>');
  const source=inner.replaceAll('&','&amp;').replaceAll('"','&quot;');
  const frame='<iframe width="'+width+'" height="960" srcdoc="'+source+'"></iframe>';
  const report='<script>window.onload=()=>{document.body.dataset.result=frames[0].document.body.dataset.result;}</script>';
  writeFileSync(target,'<!doctype html><body>'+frame+report);
  const dom=execFileSync('google-chrome',['--headless','--disable-gpu','--no-first-run',
    '--user-data-dir='+join(dir,String(width)),'--window-size=1600,1100',
    '--dump-dom','file://'+target],{encoding:'utf8',timeout:30000});
  const result=dom.match(/<body data-result="([^"]+)"/)?.[1];
  console.log(width,result);
  if(result!=='ok-'+width) throw Error('Browser smoke check failed');
}
