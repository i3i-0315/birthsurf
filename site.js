// Desktop CSV identifiers are SHA-256 hashes of UTF-8 JSON arrays with Python's default separators.
// Web Crypto is unavailable on ordinary local-network HTTP origins.
window.birthSurfHash=async function(values){
    const input=new TextEncoder().encode("["+values.map(v=>JSON.stringify(v)).join(", ")+"]");
    const hex=n=>n.toString(16).padStart(2,"0");
    if(window.crypto&&crypto.subtle){
        const digest=await crypto.subtle.digest("SHA-256",input);
        return Array.from(new Uint8Array(digest),hex).join("");
    }
    const h=new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
    const k=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
        0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
        0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
        0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
        0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
        0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
        0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
        0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    const buf=new Uint8Array(Math.ceil((input.length+9)/64)*64),view=new DataView(buf.buffer);
    buf.set(input);buf[input.length]=128;
    view.setUint32(buf.length-8,Math.floor(input.length/0x20000000));view.setUint32(buf.length-4,input.length*8);
    const w=new Uint32Array(64),rot=(x,n)=>(x>>>n)|(x<<(32-n));
    for(let offset=0;offset<buf.length;offset+=64){
        for(let i=0;i<16;i++)w[i]=view.getUint32(offset+i*4);
        for(let i=16;i<64;i++){
            const x=w[i-15],y=w[i-2];
            w[i]=w[i-16]+(rot(x,7)^rot(x,18)^(x>>>3))+w[i-7]+(rot(y,17)^rot(y,19)^(y>>>10));
        }
        let [a,b,c,d,e,f,g,last]=h;
        for(let i=0;i<64;i++){
            const t1=last+(rot(e,6)^rot(e,11)^rot(e,25))+((e&f)^(~e&g))+k[i]+w[i];
            const t2=(rot(a,2)^rot(a,13)^rot(a,22))+((a&b)^(a&c)^(b&c));
            last=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0;
        }
        [a,b,c,d,e,f,g,last].forEach((n,i)=>h[i]+=n);
    }
    return Array.from(h,n=>n.toString(16).padStart(8,"0")).join("");
};

"use strict";
// Each data file calls this loader once. Classic scripts also work from a local folder.
(() => {
    const catalog=window.birthSurfCatalog;
    const stems="甲乙丙丁戊己庚辛壬癸", branches="子丑寅卯辰巳午未申酉戌亥";
    const cycle=Array.from({length:60},(_,i)=>stems[i%10]+branches[i%12]);
    const labels={first:"首轮配图",review:"二次复核配图",ledger:"看图核验",notes:"评论文本",imported:"追加数据"};
    const cache=new Map(), pending=new Map();
    const revision=document.querySelector('meta[name="birthsurf-terms"]').content;
    const consentKey="birthsurf.web.agreement";
    let accepted=false;
    try{accepted=localStorage.getItem(consentKey)===revision;}catch(_){}
    document.getElementById("agreement").hidden=accepted;
    window.birthSurfChunk=(key,data)=>{const load=pending.get(key);if(load)load.data=data;};
    function chunk(key){
        if(!accepted)return Promise.reject(Error("请先同意用户协议。"));
        if(!catalog.chunks[key])return Promise.resolve({});
        if(cache.has(key)){
            const data=cache.get(key);cache.delete(key);cache.set(key,data);return Promise.resolve(data);
        }
        if(pending.has(key))return pending.get(key).promise;
        const script=document.createElement("script");
        const load={};
        load.promise=new Promise((resolve,reject)=>{
            function finish(){
                script.remove();pending.delete(key);
                if(!load.data){reject(Error("资料分片未能加载，请检查网络后重试。"));return;}
                cache.set(key,load.data);
                if(cache.size>32)cache.delete(cache.keys().next().value);
                resolve(load.data);
            }
            script.onload=finish;script.onerror=finish;
        });
        pending.set(key,load);script.src="data/"+catalog.chunks[key];document.head.appendChild(script);return load.promise;
    }
    function normalize(input){
        const c=String(input||"").normalize("NFKC").replace(/[\s,、，/|·-]+/g,"");
        if(c.length!==8||![0,2,4,6].every(i=>cycle.includes(c.slice(i,i+2))))throw Error("请按年、月、日、时输入四组有效干支。");
        return c;
    }
    function label(c){return c.match(/../g).join(" ");}
    async function base(c){
        const year=String(cycle.indexOf(c.slice(0,2))).padStart(2,"0");
        const month=String(branches.indexOf(c[3])).padStart(2,"0");
        const data=await chunk("p"+year+"-"+month+"-"+(branches.indexOf(c[5])%2));
        return (data[c]||[]).map(r=>({chart:c,subject:r[9]||"c:"+r[0],item:r[1],kind:catalog.enums.kind[r[2]],uid:r[3],name:r[4],rid:r[0],bv:r[5],role:catalog.enums.role[r[6]],method:catalog.enums.method[r[7]],note:r[8]}));
    }
    const timestamp=s=>new Date(s*1000).toISOString().slice(0,19).replace("T"," ");
    async function spans(term){
        const t=String(term).replace("T"," ");
        if(!/^\d{4}-\d\d-\d\d(?: \d\d:\d\d(?::\d\d)?)?$/.test(t))throw Error("请输入有效的公历日期和时间。");
        const whole=t.length===10,full=whole?t+" 00:00:00":t.length===16?t+":00":t;
        const year=+full.slice(0,4);
        if(year<1980||year>2026)throw Error("日期查询支持 1980 至 2026 年。");
        const start=Date.parse(full.replace(" ","T")+"Z")/1000;
        if(!Number.isFinite(start)||timestamp(start)!==full)throw Error("请输入有效的公历日期和时间。");
        const end=start+(whole?86400:1),list=await chunk("y"+year);
        let low=0,high=list.length;
        while(low<high){const mid=(low+high)>>>1;if(list[mid][1]<=start)low=mid+1;else high=mid;}
        const result=[];
        for(let i=low;i<list.length&&list[i][0]<end;i++){
            const [a,b,chart]=list[i];
            result.push({start:timestamp(whole?Math.max(start,a):a),end:timestamp(whole?Math.min(end,b):b),chart});
        }
        if(!result.length)throw Error("历法库缺少该日期的时段。");
        return result;
    }

    let dbPromise;
    function database(){
        if(!dbPromise){
            dbPromise=new Promise((resolve,reject)=>{
                const req=indexedDB.open("BirthSurf-Web",1);
                req.onupgradeneeded=()=>{
                    const db=req.result;
                    db.createObjectStore("proofs",{keyPath:["chart","subject","item"]}).createIndex("chart","chart");
                    db.createObjectStore("meta");
                };
                req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();dbPromise=null;};resolve(db);};
                req.onerror=()=>reject(req.error);
            }).catch(()=>null);
        }
        return dbPromise;
    }
    const read=req=>new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
    const done=tx=>new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error("保存失败，可能是浏览器存储空间不足。"));});
    async function imported(chart){
        const db=await database();if(!db)return [];
        const store=db.transaction("proofs").objectStore("proofs");
        return read(chart?store.index("chart").getAll(chart):store.getAll());
    }
    function proofKey(r){return JSON.stringify([r.subject,r.item]);}
    async function evidence(chart){
        const [built,local]=await Promise.all([base(chart),imported(chart)]);
        if(!local.length)return built;
        const existing=new Set(built.filter(x=>x.kind==="imported").map(proofKey));
        return built.concat(local.filter(p=>!existing.has(proofKey(p))));
    }
    async function recordsFor(chart){
        const records=new Map();
        for(const proof of await evidence(chart)){
            let row=records.get(proof.subject);
            if(!row){row={chart,subject:proof.subject,uid:"",rid:"",name:"",kinds:new Set(),proofs:0};records.set(proof.subject,row);}
            const uid=(proof.uid||"").trim();
            if(uid!=="0"&&uid>row.uid)row.uid=uid;
            if(proof.name>row.name)row.name=proof.name;
            if(proof.rid>row.rid)row.rid=proof.rid;
            row.kinds.add(proof.kind);row.proofs++;
        }
        for(const row of records.values()){
            row.account_key=row.uid?"uid:"+row.uid:"record:"+chart+":"+row.subject;
            row.sources=Array.from(row.kinds).join(",");
        }
        return Array.from(records.values());
    }
    const compare=(a,b)=>a<b?-1:a>b?1:0;
    function paginate(rows,n){
        const pages=Math.max(1,Math.ceil(rows.length/20)),page=Math.min(pages,Math.max(1,Number(n)||1));
        return {page,pages,rows:rows.slice((page-1)*20,page*20)};
    }
    let scratchHistory=[];
    async function history(entry){
        const db=await database();
        const update=arr=>entry?[entry,...arr.filter(r=>r.label!==entry.label)].slice(0,5):arr;
        if(!db){scratchHistory=update(scratchHistory);return scratchHistory;}
        const tx=db.transaction("meta",entry?"readwrite":"readonly"),store=tx.objectStore("meta"),end=done(tx);
        const arr=update(await read(store.get("history"))||[]);
        if(entry)store.put(arr,"history");
        await end;return arr;
    }
    async function search(mode,input,selected,n,remember){
        const term=mode==="chart"?normalize(input):input.trim();
        const intervals=mode==="chart"?[{chart:term,start:"",end:""}]:await spans(term);
        const charts=[...new Set(intervals.map(s=>s.chart))];
        if(selected&&!charts.includes(selected))throw Error("请选择本次查询中的时段。");
        const perChart=new Map(await Promise.all(charts.map(async c=>[c,await recordsFor(c)])));
        for(const s of intervals)s.count=perChart.get(s.chart).length;
        const groups=new Map();let total=0;
        for(const c of selected?[selected]:charts){
            for(const r of perChart.get(c)){
                total++;
                let g=groups.get(r.account_key);
                if(!g){g={account_key:r.account_key,uid:r.uid,name:r.name,chart:c,subject:r.subject,record_count:0,charts:new Set()};groups.set(r.account_key,g);}
                g.record_count++;g.charts.add(c);g.chart_count=g.charts.size;
                if(r.name>g.name)g.name=r.name;
                if(c<g.chart)g.chart=c;
                if(r.subject<g.subject)g.subject=r.subject;
            }
        }
        const all=Array.from(groups.values()).sort((a,b)=>b.record_count-a.record_count||compare(a.account_key,b.account_key));
        const {rows,page,pages}=paginate(all,n);
        if(remember)await history({mode,term,label:mode==="chart"?label(term):term});
        return {groups:rows,page,pages,total,accounts:all.filter(g=>g.uid).length,spans:intervals};
    }
    async function account_records(charts,key,n){
        const rows=(await Promise.all(charts.map(c=>recordsFor(normalize(c))))).flat().filter(r=>r.account_key===key);
        rows.sort((a,b)=>compare(a.chart,b.chart)||compare(a.subject,b.subject));
        const result=paginate(rows,n);return {page:result.page,pages:result.pages,records:result.rows};
    }
    async function detail(chart,subject){
        const rows=(await evidence(normalize(chart))).filter(r=>r.subject===subject);
        rows.sort((a,b)=>(b.role==="本人")-(a.role==="本人")||compare(a.kind,b.kind)||compare(a.item,b.item));
        return rows;
    }
    let summaryCache=null;
    async function status(){
        if(!catalog)throw Error("资料目录未能加载，请刷新页面后重试。");
        const db=await database();
        const imp=db?await read(db.transaction("meta").objectStore("meta").get("lastImport")):null;
        if(!summaryCache||summaryCache.version!==(imp&&imp.version)){
            const g={...catalog.stats.groups};let total=catalog.stats.total,charts=catalog.stats.charts;
            const byChart=new Map();
            for(const r of await imported()){if(!byChart.has(r.chart))byChart.set(r.chart,[]);byChart.get(r.chart).push(r);}
            for(const [chart,extra] of byChart){
                const built=await base(chart),subjects=new Set(built.map(r=>r.subject)),seen=new Set(built.filter(r=>r.kind==="imported").map(proofKey));
                if(!built.length)charts++;
                for(const r of extra){
                    if(!seen.has(proofKey(r)))g.imported=(g.imported||0)+1;
                    if(!subjects.has(r.subject)){subjects.add(r.subject);total++;}
                }
            }
            summaryCache={version:imp&&imp.version,total,charts,groups:g};
        }
        return {...summaryCache,examples:catalog.examples,can_sync:false,labels,history:await history(),last_import:imp};
    }
    function sourceUrl(r,commentOnly=false){
        if(!/^BV[A-Za-z0-9]{10}$/.test(r.bv||""))return "";
        const video="https://www.bilibili.com/video/"+r.bv+"/";
        return /^[1-9][0-9]*$/.test(r.rid||"")?video+"#reply"+r.rid:commentOnly?"":video;
    }
    function profileUrl(uid){
        return /^[1-9][0-9]*$/.test(uid)?"https://space.bilibili.com/"+uid:"";
    }
    async function copyItems(chart,items){
        const sorted=[...items].sort((a,b)=>(a.kind==="imported")-(b.kind==="imported"));
        const uid=(sorted.find(r=>profileUrl(r.uid))||{}).uid;
        const name=(sorted.find(r=>r.name&&(!uid||r.uid===uid))||sorted.find(r=>r.name&&!r.uid)||{}).name;
        const comment=sorted.map(r=>sourceUrl(r,true)).find(Boolean);
        const text="八字："+label(chart)+"\n名称："+(name||"未提供")+"\n主页链接："+(profileUrl(uid)||"未提供")+"\n原评论链接："+(comment||"未提供");
        if(navigator.clipboard&&window.isSecureContext){
            try{await navigator.clipboard.writeText(text);return;}catch(_){}
        }
        const field=document.createElement("textarea");field.value=text;field.style.cssText="position:fixed;left:0;top:0;opacity:0";
        (document.querySelector("dialog[open]")||document.body).appendChild(field);field.select();field.setSelectionRange(0,text.length);
        const ok=document.execCommand("copy");field.remove();if(!ok)throw Error("浏览器未允许复制，请选择详情中的文字手动复制。");
    }
    const headers=["八字","出生日期时间","昵称","UID","评论ID","视频BV号","人物归属","备注","记录编号"];
    function template(){
        const blob=new Blob(["\ufeff"+headers.join(",")+"\r\n"],{type:"text/csv;charset=utf-8"});
        const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="BirthSurf导入模板.csv";
        document.body.appendChild(a);a.click();a.remove();
        setTimeout(()=>URL.revokeObjectURL(a.href),30000);return true;
    }
    function csvRows(text){
        const rows=[];let cells=[],s="",quoted=false,closed=false,line=1,start=1;
        text=text.replace(/^\ufeff/,"");
        function finish(){cells.push(s);if(cells.length>1||s!=="")rows.push({cells,line:start});cells=[];s="";closed=false;start=line+1;}
        for(let i=0;i<text.length;i++){
            const ch=text[i];
            if(quoted){
                if(ch==='"'){if(text[i+1]==='"'){s+='"';i++;}else{quoted=false;closed=true;}}
                else{s+=ch;if(ch==="\n")line++;}
            }else if(ch===","){cells.push(s);s="";closed=false;}
            else if(ch==="\n"||ch==="\r"){if(ch==="\r"&&text[i+1]==="\n")i++;finish();line++;}
            else if(closed)throw Error("第 "+line+" 行的引号后应为逗号或换行。");
            else if(ch==='"'&&!s)quoted=true;
            else s+=ch;
        }
        if(quoted)throw Error("第 "+start+" 行引号未闭合。");
        if(cells.length||s||closed)finish();return rows;
    }
    async function loadCSV(file){
        const db=await database();if(!db)throw Error("当前浏览器不允许保存导入资料，请在普通浏览窗口打开。");
        let data;
        try{data=new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer());}catch(_){throw Error("文件读取失败，请使用 UTF-8 编码的 CSV。");}
        const rows=csvRows(data),header=rows.shift();
        if(!header||(!header.cells.includes("八字")&&!header.cells.includes("出生日期时间")))throw Error("CSV 至少需要「八字」或「出生日期时间」一列。");
        if(new Set(header.cells).size!==header.cells.length)throw Error("CSV 表头有重名列。");
        if(!rows.length)throw Error("CSV 只有表头，请填写数据后再导入。");
        const inputs=new Map(),baseItems=new Map();let duplicate=0;
        for(const {cells,line} of rows){
            try{
                if(cells.length>header.cells.length)throw Error("字段数超过表头。");
                const [raw,date,name,uid,rid,bv,rawRole,note,ref]=headers.map(k=>(cells[header.cells.indexOf(k)]||"").trim());
                if(date&&date.length<=10)throw Error("出生日期时间需包含明确时刻。");
                const converted=date?(await spans(date))[0].chart:"";
                const chart=normalize(raw||converted);
                if(converted&&converted!==chart)throw Error("八字与出生时刻不一致。");
                if(!/^\d*$/.test(uid)||!/^\d*$/.test(rid))throw Error("UID 和评论 ID 应填写完整数字。");
                if(bv&&!/^BV[A-Za-z0-9]{10}$/.test(bv))throw Error("视频 BV 号格式有误。");
                const role=rawRole||"未说明";
                const subject=rid?"c:"+rid:ref?"ref:"+ref:"csv:"+await window.birthSurfHash([uid,name,rawRole,note,date,bv]);
                const item=ref||await window.birthSurfHash([name,uid,bv,role,note,date]);
                const proof={chart,subject,item,uid,rid,bv,name,role,note,kind:"imported",method:date?"日期换算":"四柱录入"};
                if(!baseItems.has(chart))baseItems.set(chart,new Set((await base(chart)).filter(r=>r.kind==="imported").map(proofKey)));
                const key=JSON.stringify([chart,subject,item]);
                if(inputs.has(key)||baseItems.get(chart).has(proofKey(proof)))duplicate++;
                else inputs.set(key,proof);
            }catch(e){throw Error("第 "+line+" 行："+e.message+" 本次未写入。");}
        }
        const tx=db.transaction(["proofs","meta"],"readwrite"),store=tx.objectStore("proofs"),end=done(tx);
        const now=new Date();
        const localTime=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,19);
        const result={file:file.name,time:localTime,version:Date.now()+"-"+Math.random(),added:0,duplicate};
        for(const proof of inputs.values()){
            const key=[proof.chart,proof.subject,proof.item];
            if(await read(store.getKey(key))){result.duplicate++;continue;}
            store.add(proof);result.added++;
        }
        tx.objectStore("meta").put(result,"lastImport");await end;summaryCache=null;return result;
    }
    function import_file(){
        return new Promise((resolve,reject)=>{
            const input=document.createElement("input");input.type="file";input.accept=".csv,text/csv";input.hidden=true;document.body.appendChild(input);
            const clean=()=>{window.removeEventListener("focus",focus);input.remove();};
            const focus=()=>setTimeout(()=>{if(input.isConnected&&!input.files.length){clean();resolve(null);}},550);
            input.oncancel=()=>{clean();resolve(null);};
            input.onchange=()=>{const file=input.files[0];clean();if(file)loadCSV(file).then(resolve,reject);else resolve(null);};
            window.addEventListener("focus",focus,{once:true});input.click();
        });
    }
    const actions={search,account_records,detail,status,template,import_file,
        accept_agreement(){try{localStorage.setItem(consentKey,revision);}catch(_){}accepted=true;},
        exit_app(){document.getElementById("agreement").hidden=true;document.getElementById("declined").hidden=false;document.getElementById("read-again").focus();}
    };
    const api={};
    for(const [name,fn] of Object.entries(actions)){
        api[name]=async(...args)=>{
            try{
                if(!accepted&&name!=="accept_agreement"&&name!=="exit_app")throw Error("请先同意用户协议。");
                return {ok:true,value:await fn(...args)};
            }catch(e){return {ok:false,error:e.message||"操作未完成，请重试。"};}
        };
    }
    window.birthSurfWeb={api,copyItems,sourceUrl,profileUrl};
    document.getElementById("read-again").onclick=()=>{
        document.getElementById("declined").hidden=true;
        document.getElementById("agreement").hidden=false;
        document.getElementById("accept").disabled=document.getElementById("decline").disabled=false;
        document.getElementById("agreement-title").focus();
    };
})();

"use strict";
const $ = q => document.querySelector(q);
const all = q => Array.from(document.querySelectorAll(q));
const escapeHTML = t => String(t == null ? "" : t).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const icon = name => '<svg aria-hidden="true"><use href="#glyph-'+name+'"/></svg>';
const number = v => new Intl.NumberFormat("zh-CN").format(v || 0);
const formatted = c => ((c || "").match(/.{1,2}/gu) || []).join(" ");
const when = t => (t || "").slice(0,19).replace("T"," ");
const chartLabels=["年柱","月柱","日柱","时柱"];
const state={mode:"date",stats:null,query:null,selected:"",result:null,seq:0,detailSeq:0};
all("[data-i]").forEach(i=>i.innerHTML=icon(i.dataset.i));
const characters=["甲乙丙丁戊己庚辛壬癸","子丑寅卯辰巳午未申酉戌亥"];
const rowNames=["天干","地支"];
const chartInputs=[];
const choices=$("#chart-options");
const chartText=$("#chart-text");
let editing=null;
let activeOption=-1;

function closeChoices(){
    if(editing){
        editing.setAttribute("aria-expanded","false");
        editing.removeAttribute("aria-activedescendant");
    }
    editing=null;
    choices.hidden=true;
    activeOption=-1;
}
function openChoices(input){
    closeChoices();
    editing=input;
    const alphabet=characters[Number(input.dataset.row)];
    choices.setAttribute("aria-label",input.getAttribute("aria-label")+"候选");
    choices.style.setProperty("--columns",alphabet.length/2);
    choices.innerHTML=Array.from(alphabet,(ch,i)=>'<button id="choice-'+i+'" role="option" tabindex="-1" type="button" aria-selected="'+
        (ch===input.value)+'">'+ch+'</button>').join("");
    choices.hidden=false;
    input.setAttribute("aria-expanded","true");
}
function choose(character){
    const input=editing;
    input.value=character;
    input.dispatchEvent(new Event("input",{bubbles:true}));
    closeChoices();
    input.select();
}
function validatePillars(){
    chartLabels.forEach((pillar,i)=>{
        const stem=chartInputs[i*2], branch=chartInputs[i*2+1];
        [stem,branch].forEach((input,r)=>{
            const valid=input.value.length===1 && characters[r].includes(input.value);
            input.setCustomValidity(valid?"":"请在"+pillar+rowNames[r]+"格中选填一个"+rowNames[r]+"。");
        });
        if(stem.validity.valid && branch.validity.valid && (characters[0].indexOf(stem.value)%2)!==(characters[1].indexOf(branch.value)%2)){
            branch.setCustomValidity(pillar+"「"+stem.value+branch.value+"」不是有效干支，请核对。");
        }
    });
}
function compactChart(text){
    return text.normalize("NFKC").replace(/[\s,、，/|·-]+/g,"");
}
function setCells(letters){
    chartInputs.forEach((input,i)=>input.value=(letters[i]==="□"?"":letters[i]) || "");
    validatePillars();
}
function syncTextFromCells(){
    // Keep the column positions if the user filled a later pillar first.
    const letters=chartInputs.map(input=>input.value || "□").join("").replace(/□+$/,"");
    chartText.value=formatted(letters);
}
function fillChart(text){
    const letters=compactChart(text);
    if(letters.length!==8 || !Array.from(letters).every((c,i)=>characters[i%2].includes(c)))return false;
    setCells(letters);
    syncTextFromCells();
    return true;
}
chartText.addEventListener("input",()=>{
    const letters=Array.from(compactChart(chartText.value));
    setCells(letters.length<=8?letters:[]);
});
function chartKey(event){
    if(event.isComposing || event.keyCode===229)return;
    if(event.key==="Tab"){closeChoices();return;}
    if(event.key==="Escape" && editing){event.preventDefault();closeChoices();return;}
    if(event.key==="Enter" && editing && activeOption>=0){
        event.preventDefault();choose(choices.children[activeOption].textContent);return;
    }
    if(event.key!=="ArrowDown" && event.key!=="ArrowUp")return;
    event.preventDefault();
    if(!editing)openChoices(event.currentTarget);
    const count=choices.childElementCount;
    if(activeOption>=0)choices.children[activeOption].classList.remove("active");
    activeOption=event.key==="ArrowDown"?(activeOption+1)%count:(activeOption<=0?count-1:activeOption-1);
    const option=choices.children[activeOption];
    option.classList.add("active");
    editing.setAttribute("aria-activedescendant",option.id);
}
chartLabels.forEach((pillar,col)=>{
    const column=document.createElement("div");
    column.className="chart-col";
    column.innerHTML='<span>'+pillar+'</span>';
    rowNames.forEach((row,r)=>{
        const cell=document.createElement("div");
        cell.className="chart-cell";
        cell.innerHTML='<input required type="text" maxlength="1" autocomplete="off" spellcheck="false" placeholder="—" role="combobox" '+
            'aria-autocomplete="list" aria-expanded="false" aria-controls="chart-options" aria-label="'+pillar+row+'" data-row="'+r+'">';
        const input=cell.firstElementChild;
        input.addEventListener("focus",()=>{input.select();openChoices(input);});
        input.addEventListener("click",()=>{input.select();if(editing!==input)openChoices(input);});
        input.addEventListener("keydown",chartKey);
        input.addEventListener("input",()=>{
            validatePillars();syncTextFromCells();
            if(editing===input)openChoices(input);
        });
        input.addEventListener("paste",event=>{
            if(fillChart(event.clipboardData.getData("text"))){
                event.preventDefault();closeChoices();clearSearch();
            }
        });
        chartInputs.push(input);
        column.append(cell);
    });
    $(".chart-grid").append(column);
});
choices.addEventListener("mousedown",e=>e.preventDefault());
choices.addEventListener("click",e=>{
    const option=e.target.closest('[role="option"]');
    if(editing && option)choose(option.textContent);
});
// Close after the click lands so hiding the palette cannot move its target mid-click.
document.addEventListener("click",e=>{
    if(editing && !e.target.closest("#chart-fields"))closeChoices();
});
validatePillars();
async function call(method,...args){
    const bridge=window.birthSurfWeb || window.pywebview;
    if(!bridge || !bridge.api) throw Error("查询服务正在启动，请稍候。");
    const res=await bridge.api[method](...args);
    if(!res.ok) throw Error(res.error);
    return res.value;
}
function showError(e){$("#error").textContent=e.message;$("#error").hidden=false;}
function message(t,bad=false){const box=$("#data-message");box.textContent=t;box.hidden=!t;box.classList.toggle("bad",bad);}
function showView(v){
    $("#query-view").hidden=v!=="query";$("#data-view").hidden=v!=="data";
    all("[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===v));
    $("#crumb").textContent=v==="query"?"同八字查询":"数据管理";$(".scroll").scrollTop=0;
}
function updateBoard(chart,title,note){
    $("#pillars").innerHTML=chartLabels.map((p,i)=>'<div class="pillar"><small>'+p+'</small><b>'+escapeHTML(chart[2*i]||"·")+'</b><b>'+escapeHTML(chart[2*i+1]||"·")+'</b></div>').join("");
    $("#board-title").textContent=title;$("#board-note").textContent=note;
}
function sampleButtons(){
    return ((state.stats && state.stats.examples) || []).map(c=>'<button type="button" class="sample" data-sample="'+escapeHTML(c)+'">'+escapeHTML(formatted(c))+icon("out")+'</button>').join("");
}
function clearSearch(){
    state.seq++;state.detailSeq++;state.query=null;state.selected="";state.result=null;$("#submit").disabled=false;
    $("#intervals").hidden=true;$("#match-count").hidden=true;$("#match-accounts").hidden=true;$("#error").hidden=true;
    $("#results-heading").textContent="匹配记录";
    const filled=chartInputs.filter(i=>i.value.length===1 && characters[i.dataset.row].includes(i.value)).length;
    if(state.mode==="chart" && filled){
        const draft=chartInputs.map(i=>i.value.length===1 && characters[i.dataset.row].includes(i.value)?i.value:"·").join("");
        updateBoard(draft,"四柱预览","已填 "+filled+" / 8 字");
    }else{
        const example=state.stats && state.stats.examples && state.stats.examples[0];
        updateBoard(example || "",example?"示例四柱":"四柱排盘","查询后显示本次排盘");
    }
    $("#results").innerHTML='<div class="empty"><h3>等待查询</h3><p>输入出生信息，或从库里选一组八字试查。</p><div class="samples">'+sampleButtons()+'</div></div>';
}
function updateEntry(){
    closeChoices();
    const direct=$('input[name="chart-entry"]:checked').value==="text";
    $("#grid-fields").hidden=direct;$("#grid-fields").disabled=direct;
    $("#direct-field").hidden=!direct;chartText.disabled=!direct;
    let hint="仅填日期可查看当天各时段的匹配记录。";
    if(state.mode==="chart")hint=direct?"按年、月、日、时顺序输入八个字，四柱之间可用空格分隔。":"逐格点选或输入一个字，也可以粘贴完整八字。";
    $("#field-hint").textContent=hint;
}
all('input[name="chart-entry"]').forEach(input=>input.addEventListener("change",updateEntry));
function setMode(mode){
    state.mode=mode;
    const isDate=mode==="date";$("#date-fields").hidden=!isDate;$("#chart-fields").hidden=isDate;
    $("#date").disabled=!isDate;$("#time").disabled=!isDate;$("#chart-fields").disabled=isDate;
    $("#date").required=isDate;
    all("[data-mode]").forEach(b=>{const on=b.dataset.mode===mode;b.classList.toggle("chosen",on);b.setAttribute("aria-pressed",String(on));});
    updateEntry();
    clearSearch();
}
function showStats(s){
    state.stats=s;$("#local-state").textContent=number(s.total)+" 条";
    $("#n-total").textContent=number(s.total);$("#n-charts").textContent=number(s.charts);
    $("#sync").hidden=!s.can_sync;
    $("#evidence-label").textContent=s.can_sync?"已追加凭据":"资料凭据";
    $("#n-import").textContent=number(s.can_sync?s.groups.imported:Object.values(s.groups).reduce((sum,n)=>sum+n,0));
    const desc={first:"首轮已收录的评论配图",review:"二次复核收录的完整四柱",ledger:"已生效的原图核验读数",notes:"评论中收录的四柱与出生时间"};
    if(!s.can_sync)desc.imported="随库收录及通过 CSV 追加的资料";
    $("#sources").innerHTML=Object.keys(desc).map(k=>'<div class="source-row"><i>'+icon(k==="notes"?"book":"grid")+'</i><div><b>'+s.labels[k]+'</b><small>'+desc[k]+'</small></div><span>'+number(s.groups[k])+' 条凭据</span></div>').join("");
    $("#sync-time").textContent=(s.synced?"上次刷新 "+when(s.synced)+"。":"")+" 同一评论里的相同八字合并显示，一条记录可有多份凭据。";
    const imp=s.last_import;
    $("#import-time").textContent=imp?"最近导入 "+imp.file+" · 新增 "+number(imp.added)+" 条，重复 "+number(imp.duplicate)+" 条 · "+when(imp.time):"";
    $("#recent").innerHTML=s.history.length?s.history.map((h,i)=>'<button class="recent" data-history="'+i+'" title="'+escapeHTML(h.label)+'"><i>'+icon("clock")+'</i><span>'+escapeHTML(h.label)+'</span></button>').join(""):'<p class="aside-hint">尚无查询记录</p>';
}
function timeLabel(span,term){
    const display=t=>t.endsWith(":00")?t.slice(11,16):t.slice(11,19);
    const end=span.end.slice(0,10)>term.slice(0,10)?"24:00":display(span.end);
    return display(span.start)+" – "+end;
}
function pager(page,pages,attr){
    if(pages<=1)return "";
    return '<div class="pager"><button '+attr+'="'+(page-1)+'" '+(page===1?"disabled":"")+'>上一页</button><span>'+
        page+' / '+pages+'</span><button '+attr+'="'+(page+1)+'" '+(page===pages?"disabled":"")+'>下一页</button></div>';
}
function recordAttrs(row){
    return 'data-chart="'+escapeHTML(row.chart)+'" data-subject="'+escapeHTML(row.subject)+'"';
}
function accountRow(group,index){
    const name=group.name || (group.uid?"UID "+group.uid:"未署名");
    const multiple=group.record_count>1;
    const chart=group.chart_count===1?formatted(group.chart):number(group.chart_count)+" 组四柱";
    const summary='<span class="person"><b>'+escapeHTML(name)+'</b><small>'+
        escapeHTML(group.uid?"UID "+group.uid:"未提供 UID")+'</small></span><span class="chart-text">'+
        escapeHTML(chart)+'</span><span class="record-count">'+number(group.record_count)+' 条记录</span><i>'+icon("right")+'</i>';
    if(!multiple)return '<button class="result" '+recordAttrs(group)+'>'+summary+'</button>';
    return '<details class="account" data-group="'+index+'"><summary class="result">'+summary+
        '</summary><div class="account-body" aria-live="polite"></div></details>';
}
function memberRow(row){
    const label=row.rid?"评论 "+row.rid:(row.subject.startsWith("ref:")?"记录编号 "+row.subject.slice(4):"导入记录");
    const tags=row.sources.split(",").map(k=>'<span class="tag">'+escapeHTML(state.stats.labels[k]||k)+'</span>').join("");
    return '<button class="member" '+recordAttrs(row)+'><span class="member-chart">'+formatted(escapeHTML(row.chart))+
        '<small>'+escapeHTML(label)+'</small></span><span class="tags">'+tags+'</span><span class="open-detail">查看详情 '+icon("right")+'</span></button>';
}
async function loadAccount(details,page){
    const group=state.result.groups[Number(details.dataset.group)];
    const panel=details.querySelector(".account-body");
    const charts=state.selected?[state.selected]:[...new Set(state.result.spans.map(s=>s.chart))];
    panel.innerHTML='<p class="caption">正在读取记录…</p>';
    try{
        const result=await call("account_records",charts,group.account_key,page);
        if(!details.isConnected)return;
        panel.innerHTML=(result.records.map(memberRow).join("") || '<p class="caption">记录已更新，请重新查询。</p>')+
            pager(result.page,result.pages,"data-member-page");
    }catch(e){
        if(details.isConnected)panel.innerHTML='<p class="error">'+escapeHTML(e.message)+
            ' <button class="secondary" data-member-page="'+page+'">重试</button></p>';
    }
}
function render(r){
    const {mode,term}=state.query;
    const day=mode==="date" && term.length===10;
    $("#intervals").hidden=!day;
    if(day){
        const opts=['<option value="">全部可能时段（'+r.spans.length+' 段）</option>'];
        for(const s of r.spans) opts.push('<option value="'+escapeHTML(s.chart)+'">'+timeLabel(s,term)+'　'+formatted(s.chart)+'　·　'+number(s.count)+' 条</option>');
        $("#span-select").innerHTML=opts.join("");$("#span-select").value=state.selected;
    }
    const spans=state.selected?r.spans.filter(s=>s.chart===state.selected):r.spans;
    const chart=Array.from(spans[0].chart,(ch,i)=>spans.every(s=>s.chart[i]===ch)?ch:"·").join("");
    if(day && !state.selected) updateBoard(chart,"当日四柱",r.spans.length+" 个可能时段 · 圆点表示随时段变化");
    else updateBoard(chart,mode==="chart"?"查询四柱":"公历排盘",mode==="chart"?"按年、月、日、时四柱精确匹配":(day?term+"　"+timeLabel(spans[0],term):term+"　北京时间"));
    $("#results-heading").textContent=day&&!state.selected?"当日候选记录":"匹配记录";
    $("#match-count").textContent=number(r.total);$("#match-count").hidden=false;
    $("#match-accounts").textContent=number(r.accounts)+" 个来源账号";$("#match-accounts").hidden=!r.accounts;
    if(!r.total){
        $("#results").innerHTML='<div class="empty"><h3>未找到匹配记录</h3><p>可以核对输入，或在数据管理中追加新的命盘。</p></div>';
        return;
    }
    const note=day&&!state.selected?"只查看某个出生时段时，可在上方选择时段。":"";
    $("#results").innerHTML='<div class="list"><div class="result listhead"><span>来源账号</span><span>匹配四柱</span><span>记录数</span></div>'+
        r.groups.map(accountRow).join("")+'</div>'+pager(r.page,r.pages,"data-page")+(note?'<p class="caption">'+note+'</p>':"");

}
async function run(page=1,remember=false){
    if(!state.query)return;
    const seq=++state.seq;state.detailSeq++;
    $("#submit").disabled=true;$("#error").hidden=true;
    try{
        const r=await call("search",state.query.mode,state.query.term,state.selected,page,remember);
        if(seq!==state.seq)return;
        state.result=r;render(r);
        if(remember && window.birthSurfWeb)window.dispatchEvent(new Event("birthsurf-search-complete"));
        if(remember){const stats=await call("status");if(seq===state.seq)showStats(stats);}
    }catch(e){if(seq===state.seq)showError(e);}
    finally{if(seq===state.seq)$("#submit").disabled=false;}
}
function replay(mode,term){
    showView("query");setMode(mode);
    if(mode==="chart")fillChart(term);
    else{const [d,t]=term.split(/[ T]/);$("#date").value=d;$("#time").value=t||"";}
    state.query={mode,term};run(1,true);
}
function modal(title,html){
    $("#dialog-title").textContent=title;$("#dialog-content").innerHTML=html;
    if(!$("#dialog").open)$("#dialog").showModal();$("#dialog").scrollTop=0;
}
function proofLink(url,label){
    return url?'<a class="secondary" target="_blank" rel="noopener noreferrer" href="'+escapeHTML(url)+'">'+label+'</a>':"";
}
async function showDetails(chart,subject){
    const token=++state.detailSeq;
    try{
        const items=await call("detail",chart,subject);
        if(state.detailSeq!==token)return;
        const blocks=items.map((e,i)=>{
            const linkLabel=e.rid?"打开原评论":"打开来源视频";
            const web=window.birthSurfWeb;
            const link=web?proofLink(web.sourceUrl(e),linkLabel)+proofLink(web.profileUrl(e.uid),"打开该用户主页"):
                (e.bv?'<button class="secondary" data-proof="'+i+'">'+linkLabel+'</button>':"");
            return '<article class="proof"><h3>'+escapeHTML(state.stats.labels[e.kind])+' · '+escapeHTML(e.method)+'</h3><small>'+escapeHTML(e.name||"未署名")+'　'+escapeHTML(e.uid?"UID "+e.uid:"")+'　归属：'+escapeHTML(e.role||"未说明")+'</small>'+(e.note?'<p>'+escapeHTML(e.note)+'</p>':"")+'<small>'+escapeHTML([e.bv,e.rid?"评论 "+e.rid:""].filter(Boolean).join("　"))+'</small>'+link+'</article>';
        });
        if(!items.length)throw Error("这条记录已更新，请重新查询。");
        modal("记录详情",'<div class="detail-actions"><p class="detail-chart">'+formatted(escapeHTML(chart))+
            '</p><button type="button" id="copy-record" class="secondary" title="复制八字、名称、主页链接和原评论链接">'+
            icon("copy")+'<span aria-live="polite">一键复制</span></button></div>'+blocks.join("")+
            '<p id="detail-error" class="error" role="alert"></p>');
        const copyButton=$("#copy-record");
        const copyLabel=copyButton.querySelector("span");
        const err=$("#detail-error");
        copyButton.onclick=async()=>{
            copyButton.disabled=true;
            err.textContent="";
            try{
                if(window.birthSurfWeb)await window.birthSurfWeb.copyItems(chart,items);
                else await call("copy_record",chart,subject);
                copyLabel.textContent="已复制";
            }catch(e){
                copyLabel.textContent="一键复制";err.textContent=e.message;
            }finally{copyButton.disabled=false;}
        };
        all("[data-proof]").forEach(b=>b.onclick=async()=>{try{await call("open_source",chart,subject,items[+b.dataset.proof].id);}catch(e){$("#detail-error").textContent=e.message;}});
    }catch(e){showError(e);}
}
$("#query-form").onsubmit=e=>{
    e.preventDefault();closeChoices();
    let term=chartText.disabled?chartInputs.map(input=>input.value).join(""):chartText.value.trim();
    if(state.mode==="date")term=$("#date").value+($("#time").value?" "+$("#time").value:"");
    state.selected="";state.query={mode:state.mode,term};run(1,true);
};
all("[data-mode]").forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
all("[data-view]").forEach(b=>b.onclick=()=>showView(b.dataset.view));
all('#query-form input:not([name="chart-entry"])').forEach(i=>i.addEventListener("input",clearSearch));
$("#span-select").onchange=e=>{state.selected=e.target.value;run();};
$("#results").addEventListener("toggle",event=>{
    const details=event.target;
    if(details.matches("details.account") && details.open && !details.querySelector(".account-body").hasChildNodes()){
        loadAccount(details,1);
    }
},true);
$("#results").onclick=e=>{const b=e.target.closest("button");if(!b)return;
    if(b.dataset.sample)replay("chart",b.dataset.sample);
    if(b.dataset.page)run(+b.dataset.page);
    if(b.dataset.memberPage)loadAccount(b.closest(".account"),Number(b.dataset.memberPage));
    if(b.dataset.subject)showDetails(b.dataset.chart,b.dataset.subject);
};
$("#recent").onclick=e=>{const b=e.target.closest("button");if(b){const h=state.stats.history[+b.dataset.history];replay(h.mode,h.term);}};
$("#dismiss").onclick=()=>$("#dialog").close();
$("#dialog").onclick=e=>{if(e.target===$("#dialog")){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();}};
$("#rules").onclick=()=>modal("历法说明",'<div class="rule-text"><p><b>公历范围</b>　1980 年 1 月 1 日至 2026 年 12 月 31 日。直接查四柱可匹配范围外已收录的命盘。</p><p><b>时间口径</b>　采用固定北京时间 UTC+8，不校正出生地真太阳时。立春换年，按交节时刻换月，23:00 子初换日。</p><p><b>时辰未定</b>　仅填日期时列出这一天的所有可能四柱，交节和换日边界分别计算。</p><p><b>记录归属</b>　来源账号可能代发或举例。点开记录详情可以查看原文标注的归属。</p></div>');
async function manage(action){
    const buttons=all("#sync,#template,#import");buttons.forEach(b=>b.disabled=true);
    message(action==="sync"?"正在从原始整理库更新索引，请稍候。":"");
    try{
        const v=await call(action);
        if(action==="sync"){showStats(v);message("整理库已刷新，共有 "+number(v.total)+" 条可查询记录。");}
        else if(action==="import_file" && v){showStats(await call("status"));message("导入完成。新增 "+number(v.added)+" 条凭据，已跳过 "+number(v.duplicate)+" 条重复凭据。");}
        else if(action==="template" && v)message("已生成空白 CSV 模板。");
        if(v && action!=="template"){if(state.query)await run();else clearSearch();}
    }catch(e){message(e.message,true);}
    finally{buttons.forEach(b=>b.disabled=false);}
}
$("#sync").onclick=()=>manage("sync");$("#import").onclick=()=>manage("import_file");$("#template").onclick=()=>manage("template");
const agreement=$("#agreement");
const shell=$(".shell");
const accept=$("#accept");
const decline=$("#decline");

async function enterWorkspace(){
    agreement.hidden=true;
    shell.hidden=false;
    clearSearch();
    $(".nav.active").focus();
    try{showStats(await call("status"));clearSearch();}
    catch(e){showError(e);$("#local-state").textContent="连接失败";}
}

async function decideAgreement(agreed){
    const error=$("#agreement-error");
    error.hidden=true;
    decline.disabled=accept.disabled=true;
    try{
        if(agreed){
            await call("accept_agreement");
            await enterWorkspace();
        }else{
            await call("exit_app");
        }
    }catch(e){
        error.textContent=e.message;
        error.hidden=false;
        decline.disabled=accept.disabled=false;
    }
}
accept.onclick=()=>decideAgreement(true);
decline.onclick=()=>decideAgreement(false);
$("#review-agreement").onclick=()=>{
    shell.hidden=true;
    $("#agreement-actions").hidden=true;
    $("#agreement-back").hidden=false;
    agreement.hidden=false;
    $(".agreement-body").scrollTop=0;
    $("#agreement-title").focus();
};
$("#agreement-back").onclick=()=>{
    agreement.hidden=true;
    shell.hidden=false;
    $("#review-agreement").focus();
};
function start(){
    if(agreement.hidden){enterWorkspace();return;}
    decline.disabled=accept.disabled=false;
    $("#agreement-title").focus();
}
if(window.birthSurfWeb || (window.pywebview && window.pywebview.api))start();else window.addEventListener("pywebviewready",start,{once:true});

const more=document.createElement("button");
more.type="button";more.className="mobile-more";more.textContent="更多";more.setAttribute("aria-label","更多选项");
$(".brand").insertAdjacentElement("afterend",more);
more.onclick=()=>{
    const history=state.stats?state.stats.history:[];
    const recent=history.length?history.map((h,i)=>'<button class="mobile-action" data-mobile-history="'+i+'">'+icon("clock")+escapeHTML(h.label)+'</button>').join(""):'<p class="caption">尚无查询记录</p>';
    modal("更多",'<div class="mobile-menu"><h3>最近查询</h3>'+recent+'<div class="mobile-help"><button class="mobile-action" id="mobile-rules">'+icon("book")+'历法说明</button><button class="mobile-action" id="mobile-agreement">'+icon("layers")+'用户协议与免责声明</button></div></div>');
    all("[data-mobile-history]").forEach(b=>b.onclick=()=>{const h=history[Number(b.dataset.mobileHistory)];$("#dialog").close();replay(h.mode,h.term);});
    $("#mobile-rules").onclick=()=>$("#rules").click();
    $("#mobile-agreement").onclick=()=>{$("#dialog").close();$("#review-agreement").click();};
};
if(matchMedia("(pointer:coarse)").matches)chartInputs.forEach(input=>input.setAttribute("inputmode","none"));
const loading=document.createElement("p");
loading.className="database-loading";loading.setAttribute("role","status");loading.textContent="正在准备本机资料库…";
$(".scroll").insertBefore(loading,$(".scroll").firstChild);
function updateLoading(){loading.hidden=$("#local-state").textContent!=="连接中";}
new MutationObserver(updateLoading).observe($("#local-state"),{childList:true,subtree:true});updateLoading();
window.addEventListener("birthsurf-search-complete",()=>{
    if(more.offsetParent===null || $("#query-view").hidden || $("#dialog").open)return;
    if(document.activeElement instanceof HTMLInputElement)document.activeElement.blur();
    const target=$("#intervals").hidden?$("#results-heading").closest(".section-heading"):$("#intervals");
    target.scrollIntoView({block:"start"});
});
$("#agreement-back").addEventListener("click",()=>{if(more.offsetParent!==null)more.focus();});
